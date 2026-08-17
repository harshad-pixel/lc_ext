(function () {
  const originalFetch = window.fetch;
  const realSubmissionIds = new Set();

  window.fetch = async function (...args) {
    const response = await originalFetch.apply(this, args);

    try {
      let url = args[0];
      if (url && typeof url === "object" && url.url) {
        url = url.url; // handle Request objects, not just strings
      }

      if (typeof url === "string" && url.includes("submit")) {
        console.log("[LC DEBUG] submit-like call:", url);
        const cloned = response.clone();
        const data = await cloned.json();
        console.log("[LC DEBUG] submit response:", data);
        if (data.submission_id) {
          realSubmissionIds.add(String(data.submission_id));
        }
      }

      if (typeof url === "string" && url.includes("check")) {
        console.log("[LC DEBUG] check-like call:", url);
        const cloned = response.clone();
        const data = await cloned.json();
        console.log("[LC DEBUG] check response:", data);

        const match = url.match(/\/submissions\/detail\/(\d+)\/check\//);
        const id = match ? match[1] : null;
        console.log("[LC DEBUG] extracted id:", id, "known ids:", [...realSubmissionIds]);

        if (id && realSubmissionIds.has(id) && data.status_msg === "Accepted") {
          window.postMessage({ type: "LC_TIMER_ACCEPTED" }, "*");
          realSubmissionIds.delete(id);
        }
      }
    } catch (e) {
      console.log("[LC DEBUG] error:", e);
    }

    return response;
  };
})();