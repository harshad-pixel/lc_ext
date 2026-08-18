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

function watchForAcceptedResult() {
  alreadyDetected = false;
  let sawIntermediateState = false;

  const observer = new MutationObserver(() => {
    if (alreadyDetected) return;

    const resultEl = document.querySelector('[data-e2e-locator="submission-result"]');
    const currentText = resultEl ? resultEl.innerText.trim() : "";

    if (!sawIntermediateState) {
      if (currentText !== "Accepted") {
        sawIntermediateState = true;
        console.log("Judging in progress...");
      }
      return;
    }

    if (currentText === "Accepted") {
      alreadyDetected = true;
      observer.disconnect();

      const storageKey = "start_" + slug;
      chrome.storage.local.get([storageKey], (result) => {
        const startTime = result[storageKey];
        if (startTime) {
          const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);
          console.log("Solved", slug, "in", elapsedSeconds, "seconds");

          const historyKey = "history_" + slug;
          chrome.storage.local.get([historyKey], (result) => {
            const history = result[historyKey] || [];
            history.push(elapsedSeconds);
            chrome.storage.local.set({ [historyKey]: history });
          });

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

          chrome.storage.local.set({ [storageKey]: Date.now() });
        } else {
          console.log("No start time found for", slug);
        }
      });
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

document.addEventListener("click", (event) => {
  const submitBtn = event.target.closest('[data-e2e-locator="console-submit-button"]');
  if (submitBtn) {
    console.log("Submit button clicked — watching for result...");
    watchForAcceptedResult();
  }
});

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

    let globalText = "No global data yet";
    if (rows.length > 0) {
      const total = rows.reduce((sum, row) => sum + row.time_seconds, 0);
      const avgSeconds = Math.round(total / rows.length);
      const avgMinutes = Math.floor(avgSeconds / 60);
      const remainingSeconds = avgSeconds % 60;
      globalText = `🌍 Global avg: ${avgMinutes}m ${remainingSeconds}s (${rows.length} solves)`;
    }

    const historyKey = "history_" + slug;
    chrome.storage.local.get([historyKey], (result) => {
      const history = result[historyKey] || [];

      let myLastText = "You haven't solved this yet";
      let myAvgText = "";

      if (history.length > 0) {
        const lastTime = history[history.length - 1];
        const lastMin = Math.floor(lastTime / 60);
        const lastSec = lastTime % 60;
        myLastText = `🧍 Your last: ${lastMin}m ${lastSec}s`;

        const myTotal = history.reduce((sum, t) => sum + t, 0);
        const myAvg = Math.round(myTotal / history.length);
        const myAvgMin = Math.floor(myAvg / 60);
        const myAvgSec = myAvg % 60;
        myAvgText = `📊 Your avg: ${myAvgMin}m ${myAvgSec}s (${history.length}x)`;
      }

      const badge = document.createElement("div");
      badge.style.position = "fixed";
      badge.style.top = "80px";
      badge.style.right = "20px";
      badge.style.background = "#1a1a1a";
      badge.style.color = "white";
      badge.style.padding = "12px 16px";
      badge.style.borderRadius = "10px";
      badge.style.fontSize = "13px";
      badge.style.fontWeight = "bold";
      badge.style.zIndex = "9999";
      badge.style.boxShadow = "0 2px 10px rgba(0,0,0,0.4)";
      badge.style.lineHeight = "1.6";

      badge.innerHTML = `
        <div>${globalText}</div>
        <div>${myLastText}</div>
        ${myAvgText ? `<div>${myAvgText}</div>` : ""}
      `;

      document.body.appendChild(badge);
    });
  } catch (err) {
    console.log("Error fetching average:", err);
  }
}

showAverageTime();