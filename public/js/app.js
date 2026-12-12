document.addEventListener('submit', function (e) {
  var m = e.target.getAttribute && e.target.getAttribute('data-confirm');
  if (m && !window.confirm(m)) e.preventDefault();
});

(function () {
  var notifWrap = document.querySelector('.notif-wrap');
  if (!notifWrap) return;

  var marked = false;
  notifWrap.addEventListener('toggle', function () {
    if (!notifWrap.open || marked) return;
    var badge = notifWrap.querySelector('.notif-badge');
    if (!badge) return;
    marked = true;
    fetch('/api/notifications/read', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }
    })
      .then(function (r) {
        if (r.ok && badge) badge.remove();
      })
      .catch(function () {
        marked = false;
      });
  });

  document.addEventListener('click', function (e) {
    if (notifWrap.open && !notifWrap.contains(e.target)) {
      notifWrap.open = false;
    }
  });
})();

(function () {
  var dropdowns = Array.prototype.slice.call(document.querySelectorAll('.nav-dd'));
  if (!dropdowns.length) return;

  function closeAll(except) {
    dropdowns.forEach(function (dd) {
      if (dd !== except) {
        dd.classList.remove('open');
        var btn = dd.querySelector('.dd-btn');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  dropdowns.forEach(function (dd) {
    var btn = dd.querySelector('.dd-btn');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var isOpen = dd.classList.contains('open');
      closeAll(dd);
      if (!isOpen) {
        dd.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      } else {
        dd.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  });

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav-dd')) {
      closeAll(null);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeAll(null);
    }
  });
})();
