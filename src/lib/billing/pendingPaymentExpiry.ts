/**
 * Batas bayar order `pending_payment`. Satu sumber untuk server, halaman order,
 * dan email kedaluwarsa supaya angka 4 jam / 24 jam tidak muncul lagi.
 */
export const PENDING_PAYMENT_EXPIRY_HOURS = 12;

/**
 * Saat kolam kode unik penuh, pesanan pending yang usianya sudah melewati
 * setengah jendela bayar dilepas lebih awal. Rasio 50% sama dengan aturan
 * lama 4 jam / 2 jam, sekarang 12 jam / 6 jam.
 */
export const UNIQUE_POOL_RELEASE_AGE_HOURS = 6;
