/* Worker for the slip reader inside the packaged app. The page and its files are local (file:), and fetch() does
   not read local files, so requests for them are answered with XMLHttpRequest. Then the real worker is loaded. */
(function () {
  var realFetch = self.fetch ? self.fetch.bind(self) : null;
  self.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var absolute = new URL(url, self.location.href).href;
    if (absolute.indexOf('file:') !== 0 && realFetch) return realFetch(input, init);
    return new Promise(function (resolve, reject) {
      var request = new XMLHttpRequest();
      request.open('GET', absolute, true);
      request.responseType = 'arraybuffer';
      request.onload = function () {
        if (request.response && request.response.byteLength) resolve(new Response(request.response, { status: 200 }));
        else reject(new TypeError('local file is empty or unreadable: ' + absolute));
      };
      request.onerror = function () { reject(new TypeError('local file not readable: ' + absolute)); };
      request.send();
    });
  };
  importScripts('worker.min.js');
})();
