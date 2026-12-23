const BASE_URL = '';

export async function fetchSettings() {
  const res = await fetch(`${BASE_URL}/api/settings`);
  if (!res.ok) throw new Error('فشل جلب الإعدادات');
  return res.json();
}

export async function updateApiKey(apiKey) {
  const res = await fetch(`${BASE_URL}/api/settings/api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل تحديث المفتاح');
  }
  return res.json();
}

export async function fetchJobs() {
  const res = await fetch(`${BASE_URL}/api/jobs`);
  if (!res.ok) throw new Error('فشل جلب قائمة العمليات');
  return res.json();
}

export async function fetchJobDetails(jobId) {
  const res = await fetch(`${BASE_URL}/api/jobs/${jobId}`);
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل جلب تفاصيل العملية');
  }
  return res.json();
}

export async function createAndProcessJob(formData) {
  const res = await fetch(`${BASE_URL}/api/jobs/process`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل بدء معالجة الكشوفات');
  }
  return res.json();
}

export async function overrideTransaction(jobId, txId, payload) {
  const res = await fetch(`${BASE_URL}/api/jobs/${jobId}/transactions/${txId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل تعديل العملية');
  }
  return res.json();
}

export async function addTransaction(jobId, payload) {
  const res = await fetch(`${BASE_URL}/api/jobs/${jobId}/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل إضافة العملية');
  }
  return res.json();
}

export async function deleteTransaction(jobId, txId) {
  const res = await fetch(`${BASE_URL}/api/jobs/${jobId}/transactions/${txId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل حذف العملية');
  }
  return res.json();
}

export function getExcelExportUrl(jobId) {
  return `${BASE_URL}/api/jobs/${jobId}/export`;
}

export async function deleteJob(jobId) {
  const res = await fetch(`${BASE_URL}/api/jobs/${jobId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل حذف العملية');
  }
  return res.json();
}

export async function searchGuide(query, limit = 25) {
  const res = await fetch(`${BASE_URL}/api/guide/search?q=${encodeURIComponent(query)}&limit=${limit}`);
  if (!res.ok) throw new Error('فشل البحث في الدليل');
  return res.json();
}

export async function fetchGuideStats() {
  const res = await fetch(`${BASE_URL}/api/guide/stats`);
  if (!res.ok) throw new Error('فشل جلب إحصائيات الدليل');
  return res.json();
}

export async function fetchGuideList(page = 1, perPage = 50, search = '') {
  const url = `${BASE_URL}/api/guide/list?page=${page}&per_page=${perPage}${search ? `&search=${encodeURIComponent(search)}` : ''}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('فشل جلب قائمة الدليل');
  return res.json();
}

export async function uploadGuideExcel(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${BASE_URL}/api/guide/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'فشل رفع ملف الدليل');
  }
  return res.json();
}

export async function fetchCacheList(search = '', page = 1) {
  const url = `${BASE_URL}/api/settings/cache?page=${page}&per_page=50${search ? `&search=${encodeURIComponent(search)}` : ''}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('فشل جلب الكاش');
  return res.json();
}

export async function deleteCacheItem(senderName) {
  const res = await fetch(`${BASE_URL}/api/settings/cache/${encodeURIComponent(senderName)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('فشل حذف العنصر من الكاش');
  return res.json();
}

