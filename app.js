(() => {
  const userKey = "afterlight-demo-user";
  const tripKey = "afterlight-demo-trip";
  const read = (key) => {
    try { return JSON.parse(localStorage.getItem(key) || "null"); }
    catch { return null; }
  };
  const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const user = read(userKey);
  const path = window.location.pathname.toLowerCase();
  const needsSession = /\/(plan|trips|safety)\.html$/.test(path);

  if (needsSession && !user) {
    window.location.replace("index.html");
    return;
  }

  document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", () => {
      localStorage.removeItem(userKey);
      window.location.href = "index.html";
    });
  });

  const toast = (message) => {
    const element = document.querySelector("#toast");
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => { element.hidden = true; }, 3500);
  };

  const planForm = document.querySelector("#trip-form");
  if (planForm) {
    const faceButton = document.querySelector("#face-check");
    const faceStatus = document.querySelector("#face-status");
    const startButton = document.querySelector("#start-trip");
    let verified = false;
    const setDateDefaults = () => {
      const now = new Date();
      const arrival = new Date(now.getTime() + 30 * 60000);
      const localInputValue = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      document.querySelector("#dispatch-time").value = localInputValue(now);
      document.querySelector("#arrival-time").value = localInputValue(arrival);
    };
    setDateDefaults();

    faceButton.addEventListener("click", () => {
      faceButton.disabled = true;
      faceButton.textContent = "Checking...";
      faceStatus.textContent = "Running a visual-only identity check simulation...";
      window.setTimeout(() => {
        verified = true;
        faceButton.textContent = "Demo verified";
        faceStatus.textContent = "Demo identity confirmed. No camera was opened and no face data was captured.";
        startButton.disabled = false;
        startButton.textContent = "Start demo trip";
      }, 1000);
    });

    planForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const message = document.querySelector("#trip-message");
      message.textContent = "";
      if (!planForm.reportValidity()) return;
      const dispatchAt = document.querySelector("#dispatch-time").value;
      const arrivalAt = document.querySelector("#arrival-time").value;
      if (new Date(arrivalAt) <= new Date(dispatchAt)) {
        message.textContent = "Expected home time must be after your departure time.";
        return;
      }
      if (!verified) {
        message.textContent = "Run the face-check simulation before starting this demo trip.";
        return;
      }
      save(tripKey, {
        destination: document.querySelector("#destination").value.trim(),
        contact: document.querySelector("#trusted-contact").value.trim(),
        dispatchAt,
        arrivalAt,
        startedAt: Date.now(),
        stage: "travel",
        completedAt: null
      });
      window.location.href = "trips.html";
    });
  }

  const tripStatus = document.querySelector("#trip-status");
  if (tripStatus) {
    const trip = read(tripKey);
    const emptyState = document.querySelector("#empty-state");
    const tripContent = document.querySelector("#trip-content");
    const stages = [
      { key: "reminder", status: "Check-in reminder", notice: "Reminder preview: your expected arrival time has passed. Please check in or tap ‘I’m home’." },
      { key: "contact", status: "Trusted contact", notice: () => `Contact preview: a message would be prepared for ${trip?.contact || "your trusted contact"}. Nothing was sent.` },
      { key: "sos", status: "SOS escalation preview", notice: "Emergency escalation preview: this demo would show local emergency options. No police, emergency service, or helpline was contacted." }
    ];
    let stageTimer;

    const formatTime = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
    const renderStage = (stage) => {
      trip.stage = stage.key;
      save(tripKey, trip);
      tripStatus.dataset.stage = stage.key;
      tripStatus.textContent = stage.status;
      document.querySelector("#trip-notice").textContent = typeof stage.notice === "function" ? stage.notice() : stage.notice;
      document.querySelectorAll(".timeline-item").forEach((item, index) => {
        item.classList.toggle("is-active", index === stages.indexOf(stage));
        item.classList.toggle("is-done", index < stages.indexOf(stage));
      });
    };
    const finishSequence = () => {
      const missedButton = document.querySelector("#missed-button");
      missedButton.disabled = true;
      missedButton.textContent = "Demo sequence complete";
    };
    const advanceStage = () => {
      const index = stages.findIndex((stage) => stage.key === trip.stage);
      const nextStage = stages[index + 1];
      if (!nextStage) {
        finishSequence();
        return;
      }
      renderStage(nextStage);
      if (nextStage.key !== "sos") stageTimer = window.setTimeout(advanceStage, 10000);
      else finishSequence();
    };

    if (!trip) {
      emptyState.hidden = false;
      tripContent.hidden = true;
    } else {
      emptyState.hidden = true;
      tripContent.hidden = false;
      document.querySelector("#trip-destination").textContent = trip.destination;
      document.querySelector("#trip-route").textContent = `Trusted contact: ${trip.contact}`;
      document.querySelector("#trip-dispatch").textContent = formatTime(trip.dispatchAt);
      document.querySelector("#trip-arrival").textContent = formatTime(trip.arrivalAt);
      if (trip.completedAt) {
        trip.stage = "arrived";
        tripStatus.dataset.stage = "arrived";
        tripStatus.textContent = "Arrived safely";
        document.querySelector("#trip-notice").textContent = "Check-in complete. In a live service, this would notify your trusted contact. This demo sent nothing.";
        document.querySelector("#arrived-button").disabled = true;
        document.querySelector("#missed-button").disabled = true;
        document.querySelector("#missed-button").textContent = "Check-in complete";
      } else if (trip.stage === "travel") {
        tripStatus.dataset.stage = "travel";
        tripStatus.textContent = "On the way";
        const elapsed = Date.now() - trip.startedAt;
        if (elapsed >= 15000) renderStage(stages[0]);
        else stageTimer = window.setTimeout(() => renderStage(stages[0]), 15000 - elapsed);
      } else {
        const stageIndex = stages.findIndex((stage) => stage.key === trip.stage);
        renderStage(stages[Math.max(stageIndex, 0)]);
        if (stageIndex < stages.length - 1) stageTimer = window.setTimeout(advanceStage, 10000);
        else finishSequence();
      }
    }

    document.querySelector("#arrived-button").addEventListener("click", () => {
      window.clearTimeout(stageTimer);
      if (!trip) return;
      trip.completedAt = Date.now();
      trip.stage = "arrived";
      save(tripKey, trip);
      tripStatus.dataset.stage = "arrived";
      tripStatus.textContent = "Arrived safely";
      document.querySelector("#trip-notice").textContent = "Check-in complete. In a live service, this would notify your trusted contact. This demo sent nothing.";
      document.querySelector("#arrived-button").disabled = true;
      document.querySelector("#missed-button").disabled = true;
      document.querySelector("#missed-button").textContent = "Check-in complete";
      document.querySelectorAll(".timeline-item").forEach((item) => item.classList.remove("is-active"));
    });

    document.querySelector("#missed-button").addEventListener("click", () => {
      if (!trip || trip.completedAt) return;
      window.clearTimeout(stageTimer);
      trip.stage = "travel";
      advanceStage();
    });

    document.querySelector("#new-trip").addEventListener("click", () => {
      window.clearTimeout(stageTimer);
      localStorage.removeItem(tripKey);
      window.location.href = "plan.html";
    });
  }

  const contactForm = document.querySelector("#contact-form");
  if (contactForm) {
    const contactInput = document.querySelector("#contact-name");
    const contactValue = document.querySelector("#saved-contact");
    const stored = read("afterlight-demo-contact");
    if (stored) {
      contactInput.value = stored.name || "";
      contactValue.textContent = stored.name || "Not set";
    }
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;
      const contact = { name: contactInput.value.trim(), updatedAt: Date.now() };
      save("afterlight-demo-contact", contact);
      const trip = read(tripKey);
      if (trip && !trip.completedAt) {
        trip.contact = contact.name;
        save(tripKey, trip);
      }
      contactValue.textContent = contact.name;
      toast("Trusted contact saved on this device for the demo.");
    });
  }
})();
