(function () {
  var roles = document.querySelectorAll('input[name=role]'), g = document.getElementById('f-gov'), c = document.getElementById('f-country');
  if (!g || !c) return;
  var gs = g.querySelector('select'), cs = c.querySelector('select'), saved = cs.value === 'EG' ? '' : cs.value;
  function sync() {
    var seller = document.querySelector('input[name=role]:checked').value === 'seller';
    g.hidden = !seller; gs.disabled = !seller;
    if (seller) { if (cs.value !== 'EG') saved = cs.value; cs.value = 'EG'; cs.disabled = true; } // sellers: Egypt only, locked
    else { cs.disabled = false; cs.value = saved; }
  }
  roles.forEach(function (r) { r.addEventListener('change', sync); }); sync();
})();
