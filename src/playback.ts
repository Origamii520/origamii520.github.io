// Each entry is the start time in milliseconds. A negative value continues
// the previous keyframe group. A positive entry can be played on its own.
interface Recording {
  path: string;
  codecs: string;
  duration: number;
  timeline: number[];
}
declare const __STREAMS__: Record<string, Recording>;
const startAt = (film: Recording, i: number) =>
  Math.abs(film.timeline[i]) / 1000;
const url = (film: Recording, i: number) => film.path + i + ".m4s";
const mime = (film: Recording) => 'video/mp4; codecs="' + film.codecs + '"';
function canStream(film: Recording) {
  return (
    !!film &&
    typeof MediaSource !== "undefined" &&
    MediaSource.isTypeSupported(mime(film))
  );
}
export function metered() {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  return !!(connection?.saveData || connection?.effectiveType?.includes("2g"));
}
function keyFor(film: Recording, time: number) {
  let i = 0;
  for (
    let j = 1;
    j < film.timeline.length && startAt(film, j) <= time + 0.001;
    j++
  ) {
    if (film.timeline[j] >= 0) i = j;
  }
  return i;
}

interface Lead {
  response: Promise<Response>;
  claim?: (signal: AbortSignal) => void;
}
const leads = new Map<string, Lead>();
async function download(
  path: string,
  signal: AbortSignal,
  priority: RequestPriority,
  offset = 0,
) {
  const response = await fetch(path, {
    signal,
    priority,
    headers: offset ? { Range: "bytes=" + offset + "-" } : undefined,
  });
  if (!response.ok) throw new Error("Segment unavailable");
  // Never append a duplicate prefix into a partially decoded fragment.
  if (
    offset &&
    (response.status !== 206 ||
      !response.headers
        .get("content-range")
        ?.startsWith("bytes " + offset + "-"))
  )
    throw new Error("Invalid resume offset");
  return response;
}

// Prepare just one small introduction, only near a poster or on intent.
// Keep it in memory for instant replays. All five total less than 0.5 MiB.
export function prime(id: string) {
  const film = __STREAMS__[id];
  if (!canStream(film) || metered() || leads.has(id) || document.hidden) return;
  const lifetime = new AbortController();
  function cancel() {
    if (leads.get(id) !== lead) return;
    leads.delete(id);
    lifetime.abort();
  }
  const timeout = window.setTimeout(cancel, 12000);
  const lead: Lead = {
    response: download(url(film, 0), lifetime.signal, "high"),
    // Once playback starts its idle deadline owns the transfer. A preview's
    // original expiry must never cut off an actively streaming response.
    claim(signal) {
      clearTimeout(timeout);
      signal.addEventListener("abort", cancel, { once: true });
    },
  };
  leads.set(id, lead);
  void lead.response
    .then(async (response) => {
      const data = await response.clone().arrayBuffer();
      if (leads.get(id) === lead)
        leads.set(id, { response: Promise.resolve(new Response(data)) });
    })
    .catch(cancel)
    .finally(() => clearTimeout(timeout));
}

export function attachVideo(
  el: HTMLVideoElement,
  id: string,
  at: number,
  failed: () => void,
) {
  const film = __STREAMS__[id];
  const original = "/videos/" + id + ".mp4";
  const listeners = new AbortController();
  const { signal } = listeners;
  let objectURL = "",
    native = false;
  let stream: MediaSource | undefined;
  let buffer: SourceBuffer | undefined;
  let request: AbortController | undefined;
  let next = 0,
    loading = -1,
    complete = false;
  let stopped = false,
    leaving = false;
  // Hide a round trip for the next fragment on high-latency links. Only
  // advance one response, after playback starts. The reader is still ordered.
  let upcoming:
    | {
        index: number;
        controller: AbortController;
        result: Promise<Response | undefined>;
      }
    | undefined;
  const conserve = metered();
  function cancelAhead() {
    upcoming?.controller.abort();
    upcoming = undefined;
  }
  function lookAhead() {
    if (
      stopped ||
      leaving ||
      native ||
      conserve ||
      upcoming ||
      loading < 1 ||
      el.paused ||
      el.seeking ||
      document.hidden
    )
      return;
    const index = loading + 1;
    if (
      index >= film.timeline.length ||
      startAt(film, index) - el.currentTime > 9
    )
      return;
    const controller = new AbortController();
    upcoming = {
      index,
      controller,
      result: download(url(film, index), controller.signal, "low").catch(
        () => undefined,
      ),
    };
  }
  const play = () => {
    void el.play().catch(() => {
      /* Leave native controls for autoplay restrictions. */
    });
  };
  function release() {
    cancelAhead();
    request?.abort();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = "";
  }
  function progressive() {
    if (stopped || native) return;
    // Zero is a real seek target, including when a later chapter opened first.
    const here = el.readyState ? el.currentTime : at;
    native = true;
    release();
    if (here > 0)
      el.addEventListener(
        "loadedmetadata",
        () => {
          if (!el.seeking && !el.currentTime) el.currentTime = here;
        },
        { once: true, signal },
      );
    el.src = original;
    play();
  }
  el.addEventListener(
    "error",
    () => {
      if (!el.error || stopped) return;
      if (native) failed();
      else progressive();
    },
    { signal },
  );
  function append(
    data: ArrayBuffer | Uint8Array<ArrayBuffer>,
    job: AbortSignal,
  ) {
    return new Promise<void>((resolve, reject) => {
      const target = buffer!;
      function done() {
        target.removeEventListener("updateend", done);
        job.removeEventListener("abort", done);
        if (job.aborted) reject(job.reason);
        else resolve();
      }
      job.throwIfAborted();
      target.appendBuffer(data);
      target.addEventListener("updateend", done);
      job.addEventListener("abort", done, { once: true });
    });
  }
  async function read(
    i: number,
    job: AbortSignal,
    touch: (count?: number) => void,
    offset: number,
    early?: Promise<Response | undefined>,
  ) {
    const lead = i === 0 && !offset ? leads.get(id) : undefined;
    lead?.claim?.(job);
    const cached = lead && (await lead.response.catch(() => undefined));
    const warm = cached?.clone() ?? (await early);
    job.throwIfAborted();
    if (leaving) throw new DOMException("Page leaving", "AbortError");
    const response =
      warm ??
      (await download(
        url(film, i),
        job,
        el.readyState < 3 ? "high" : "auto",
        offset,
      ));
    touch();
    if (!response.body) {
      await append(await response.arrayBuffer(), job);
      return;
    }
    const reader = response.body.getReader();
    // Track only bytes accepted by the decoder. An interrupted connection
    // can then resume the same fragment without replacing the media element.
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      await append(part.value, job);
      touch(part.value.byteLength);
    }
  }
  function ahead(time: number) {
    const ranges = el.buffered;
    for (let i = 0; i < ranges.length; i++)
      if (ranges.start(i) <= time + 0.025 && ranges.end(i) > time)
        return ranges.end(i) - time;
    return 0;
  }
  function pump() {
    if (native || stopped || leaving || !buffer || loading !== -1 || complete)
      return;
    const position = el.readyState ? el.currentTime : at;
    if (next === film.timeline.length) {
      complete = true;
      if (stream?.readyState === "open") stream.endOfStream();
      return;
    }
    if (ahead(position) > (el.paused ? 3 : 12)) return;
    const i = next;
    loading = i;
    const queued = upcoming?.index === i ? upcoming : undefined;
    if (!queued) cancelAhead();
    upcoming = undefined;
    let received = 0;
    function transfer(retry: boolean) {
      const early = retry ? undefined : queued;
      const controller = (request = early?.controller ?? new AbortController());
      let timeout: number;
      function recover() {
        if (
          controller.signal.aborted ||
          request !== controller ||
          native ||
          stopped
        )
          return;
        // WebKit can cancel fetch before pagehide during a reload. Never
        // start a new transfer in the departing document. A restored tab
        // may continue this same fragment at the last decoded byte.
        if (leaving) {
          clearTimeout(timeout);
          window.addEventListener("pageshow", recover, { once: true, signal });
          return;
        }
        controller.abort();
        if (retry || buffer?.updating) progressive();
        else {
          cancelAhead();
          transfer(true);
        }
      }
      function touch(bytes = 0) {
        received += bytes;
        clearTimeout(timeout);
        // Reset on progress, even if a full fragment takes many seconds.
        timeout = window.setTimeout(recover, retry ? 12000 : 9000);
      }
      touch();
      void read(i, controller.signal, touch, received, early?.result)
        .then(() => {
          if (controller.signal.aborted) return;
          loading = -1;
          next = i + 1;
          pump();
        })
        .catch(recover)
        .finally(() => clearTimeout(timeout));
    }
    transfer(false);
  }
  function jump() {
    if (!buffer || native || stopped) return;
    const time = el.currentTime;
    const i = keyFor(film, time);
    const available = ahead(time),
      end = time + available;
    // A backward seek can land inside an old island of buffered data.
    // Resume that island rather than filling a now irrelevant later one.
    const scheduled =
      next < film.timeline.length ? startAt(film, next) : film.duration;
    if (
      (available > 0 && end >= film.duration - 0.065) ||
      (loading >= 0 && keyFor(film, scheduled) === i) ||
      (available > 0 && scheduled >= time && scheduled <= end + 0.12)
    ) {
      pump();
      return;
    }
    cancelAhead();
    request?.abort();
    if (stream?.readyState === "open") buffer.abort();
    complete = false;
    loading = -1;
    next = available > 0 ? keyFor(film, end + 0.12) : i;
    pump();
  }
  if (canStream(film)) {
    stream = new MediaSource();
    stream.addEventListener(
      "sourceopen",
      () => {
        if (native || stopped) return;
        try {
          buffer = stream!.addSourceBuffer(mime(film));
          buffer.addEventListener("error", progressive, { signal });
          stream!.duration = film.duration;
          next = keyFor(film, at);
          pump();
        } catch {
          progressive();
        }
      },
      { once: true, signal },
    );
    const leave = () => {
      leaving = true;
    };
    window.addEventListener("beforeunload", leave, { signal });
    window.addEventListener("pagehide", leave, { signal });
    window.addEventListener(
      "pageshow",
      () => {
        leaving = false;
        pump();
      },
      { signal },
    );
    el.addEventListener("seeking", jump, { signal });
    el.addEventListener("timeupdate", pump, { signal });
    el.addEventListener("timeupdate", lookAhead, { signal });
    el.addEventListener("playing", lookAhead, { signal });
    el.addEventListener("pause", cancelAhead, { signal });
    el.addEventListener("play", pump, { signal });
    el.addEventListener("waiting", pump, { signal });
    objectURL = URL.createObjectURL(stream);
    el.src = objectURL;
    play();
  } else progressive();
  return () => {
    stopped = true;
    listeners.abort();
    release();
    el.pause();
    el.removeAttribute("src");
    el.load();
  };
}
