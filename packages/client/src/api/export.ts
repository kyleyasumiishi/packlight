/** Trigger a file download from an export endpoint */
function downloadFile(url: string) {
  const link = document.createElement('a');
  link.href = url;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportItemsCsv() {
  downloadFile('/api/export/items?format=csv');
}

export function exportItemsJson() {
  downloadFile('/api/export/items?format=json');
}

export function exportTripCsv(tripId: number) {
  downloadFile(`/api/export/trip/${tripId}?format=csv`);
}

export function exportTripJson(tripId: number) {
  downloadFile(`/api/export/trip/${tripId}?format=json`);
}

export function exportAllTripsCsv() {
  downloadFile('/api/export/trips?format=csv');
}

export function exportAllTripsJson() {
  downloadFile('/api/export/trips?format=json');
}

export function exportListCsv(listId: number) {
  downloadFile(`/api/export/list/${listId}?format=csv`);
}

export function exportListJson(listId: number) {
  downloadFile(`/api/export/list/${listId}?format=json`);
}
