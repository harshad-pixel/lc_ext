const SUPABASE_URL = "https://xgbipdgrptkxsbuctuhh.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhnYmlwZGdycHRreHNidWN0dWhoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY5NTQxNDcsImV4cCI6MjEwMjUzMDE0N30.msREtQ_wxcaBkxjg3Fxl5lQ1hc89rrxSgNVXVAjzPRs";

const slug = location.pathname.split("/")[2];

if (slug) {
  const storageKey = "start_" + slug;

  chrome.storage.local.get([storageKey], (result) => {
    if (!result[storageKey]) {
      const startTime = Date.now();
      chrome.storage.local.set({ [storageKey]: startTime });
      console.log("Timer started for", slug, "at", new Date(startTime));
    } else {
      console.log("Timer already running for", slug, "since", new Date(result[storageKey]));
    }
  });
}

let alreadyDetected = false;

const observer = new MutationObserver(() => {
  if (alreadyDetected) return;

  const resultEl = document.querySelector('[data-e2e-locator="submission-result"]');
  if (resultEl && resultEl.innerText.trim() === "Accepted") {
    alreadyDetected = true;

    const storageKey = "start_" + slug;
    chrome.storage.local.get([storageKey], (result) => {
      const startTime = result[storageKey];
      if (startTime) {
        const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);
        console.log("Solved", slug, "in", elapsedSeconds, "seconds");

        fetch(`${SUPABASE_URL}/rest/v1/submissions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": SUPABASE_KEY,
            "Authorization": `Bearer ${SUPABASE_KEY}`
          },
          body: JSON.stringify({ slug: slug, time_seconds: elapsedSeconds })
        })
          .then((res) => {
            if (res.ok) {
              console.log("Sent to Supabase successfully");
            } else {
              console.log("Supabase error, status:", res.status);
            }
          })
          .catch((err) => console.log("Network error:", err));

        chrome.storage.local.remove(storageKey);
      } else {
        console.log("No start time found for", slug);
      }
    });
  }
});

observer.observe(document.body, { childList: true, subtree: true });

async function showAverageTime() {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/submissions?slug=eq.${slug}&select=time_seconds`,
      {
        headers: {
          "apikey": SUPABASE_KEY,
          "Authorization": `Bearer ${SUPABASE_KEY}`
        }
      }
    );
    const rows = await res.json();

    if (rows.length === 0) {
      console.log("No submissions yet for", slug);
      return;
    }

    const total = rows.reduce((sum, row) => sum + row.time_seconds, 0);
    const avgSeconds = Math.round(total / rows.length);
    const avgMinutes = Math.floor(avgSeconds / 60);
    const remainingSeconds = avgSeconds % 60;

    console.log("Average time for", slug, ":", avgSeconds, "seconds, from", rows.length, "submissions");

    const badge = document.createElement("div");
    badge.innerText = `⏱ Avg time: ${avgMinutes}m ${remainingSeconds}s (${rows.length} solves)`;
    badge.style.position = "fixed";
    badge.style.top = "80px";
    badge.style.right = "20px";
    badge.style.background = "#2cbb5d";
    badge.style.color = "white";
    badge.style.padding = "8px 14px";
    badge.style.borderRadius = "8px";
    badge.style.fontSize = "14px";
    badge.style.fontWeight = "bold";
    badge.style.zIndex = "9999";
    badge.style.boxShadow = "0 2px 6px rgba(0,0,0,0.3)";

    document.body.appendChild(badge);
  } catch (err) {
    console.log("Error fetching average:", err);
  }
}

showAverageTime();