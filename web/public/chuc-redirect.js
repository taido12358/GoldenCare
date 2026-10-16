// Chuyển link thiệp kiểu cũ (…/chuc.html#view/<id>) sang đường dẫn mới (/v/<id>).
// Giữ nguyên tên miền nếu đang ở tên miền thiệp; ở tên miền khác (vd goldenmemories.vn) thì đưa về tên miền thiệp chính thức.
(function () {
  var CARD_HOSTS = ['guiyeuthuong.goldenmemories.vn', 'chuc.taido.fun']
  var origin = CARD_HOSTS.indexOf(location.hostname) >= 0 ? location.origin : 'https://guiyeuthuong.goldenmemories.vn'
  var m = /^#view\/([\w-]+)/.exec(location.hash)
  location.replace(origin + (m ? '/v/' + m[1] : '/'))
})()
