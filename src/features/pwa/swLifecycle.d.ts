export function hasPendingUpdate(
  registration: ServiceWorkerRegistration,
  hasController: () => boolean,
): ServiceWorker | null;

export function trackInstallingWorker(
  worker: ServiceWorker | null,
  hasController: () => boolean,
  onPending: (worker: ServiceWorker) => void,
): () => void;

export function shouldReloadOnControllerChange(
  updateAccepted: boolean,
  alreadyReloaded: boolean,
): boolean;
