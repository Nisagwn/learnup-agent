// FOUC ÖNLEME — tema sınıfı React'ten ÖNCE basılır. Aksi hâlde koyu temalı kullanıcı
// her açılışta bir kare beyaz "çakma" görür (theme.tsx useEffect'i ilk boyadan sonra koşar).
// Ayrı dosya: güvenlik kuralı (CSP) sayfa içi betiğe izin vermez. Değişirse index.html'deki ?v= artırılır.
// Anahtar ve değerler lib/theme.tsx ile birebir aynı olmak ZORUNDA ('learnup.theme').
(function () {
  try {
    var t = localStorage.getItem('learnup.theme');
    if (t !== 'light' && t !== 'dark') t = 'light'; // VARSAYILAN AÇIK (Gün Işığı); OS tercihi yok sayılır
    if (t === 'dark') document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = t;
    document.documentElement.style.background = t === 'dark' ? '#14254b' : '#1b4d5e';
    if (t === 'dark') document.querySelector('meta[name=theme-color]').content = '#14254b';
  } catch (e) { /* localStorage kapalıysa varsayılan açık */ }
})();
