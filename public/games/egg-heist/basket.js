let database;

function openBasket() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('nunus-egg-heist', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('basket');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

// Read and write in the same transaction so tabs cannot reserve the same egg.
export async function updateBasket(change) {
  const db = await openBasket();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('basket', change ? 'readwrite' : 'readonly');
    const store = transaction.objectStore('basket');
    const request = store.get('inventory');
    let basket;
    request.onsuccess = () => {
      basket = request.result ?? { count: 0, receipts: {} };
      if (change) {
        change(basket);
        store.put(basket, 'inventory');
      }
    };
    transaction.oncomplete = () => resolve(basket);
    transaction.onabort = () => reject(transaction.error);
  });
}
