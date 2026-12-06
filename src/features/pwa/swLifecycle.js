function hasPendingUpdate(registration, hasController) {
  if (!hasController()) return null;

  if (registration.waiting) return registration.waiting;

  const installing = registration.installing;
  return installing?.state === "installed" ? installing : null;
}

function trackInstallingWorker(worker, hasController, onPending) {
  if (!worker) return () => {};

  let reportedPending = false;
  const onStateChange = () => {
    if (!reportedPending && worker.state === "installed" && hasController()) {
      reportedPending = true;
      onPending(worker);
    }
  };

  worker.addEventListener("statechange", onStateChange);
  onStateChange();

  return () => worker.removeEventListener("statechange", onStateChange);
}

function shouldReloadOnControllerChange(updateAccepted, alreadyReloaded) {
  return updateAccepted && !alreadyReloaded;
}

module.exports = {
  hasPendingUpdate,
  shouldReloadOnControllerChange,
  trackInstallingWorker,
};
