export async function createOrder(batchId, currency = 'INR') {
  const token = localStorage.getItem('token');
  const res = await fetch('http://localhost:5000/api/payments/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ batchId, currency })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to create payment order');
  return data; // { orderId, amount, currency, paymentId, keyId, gateway }
}

export async function verifyPayment({ orderId, paymentId, signature }) {
  const token = localStorage.getItem('token');
  const res = await fetch('http://localhost:5000/api/payments/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ orderId, paymentId, signature })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Payment verification failed');
  return data;
}