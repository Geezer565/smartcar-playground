"""Pack the same simulator into one HTML document, usable from file://."""
from base64 import b64encode
import json
from zipfile import ZipFile, ZIP_DEFLATED


def build_offline(site, runtime_files):
    def source(name):
        return (site / name).read_text(encoding="utf-8")

    def encoded(name):
        return b64encode((site / name).read_bytes()).decode("ascii")

    assets = {name: encoded("runtime/" + name) for name in runtime_files
              if not name.endswith(".js")}
    assets["kit.zip"] = encoded("kit.zip")
    # The runtime resolves filenames relative to its index. Only this worker
    # sees the local fetch implementation. Missing files never go online.
    worker = "const embedded = " + json.dumps(assets) + ";\n" + r"""
self.fetch = async request => {
  const name = String(request.url || request).split("/").pop();
  if (!Object.hasOwn(embedded, name)) throw Error("Missing offline file: " + name);
  const type = name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
  const bytes = Uint8Array.from(atob(embedded[name]), c => c.charCodeAt(0));
  return new Response(bytes, {headers: {"Content-Type": type}});
};
self.offlineRoot = "https://offline.invalid/";
"""
    worker += "\n;\n".join(source(name) for name in
                          ("runtime/pyodide.js", "runtime/pyodide.asm.js", "worker.js"))
    bundle = {name: source(name) for name in
              ("three.module.min.js", "world.js", "bench.js", "draw.js", "presets.js", "app.js")}
    bundle["worker.js"] = worker
    bundle["NOTICE.txt"] = "\n\n".join(source(name) for name in
                                      ("NOTICE.txt", "LICENSE.txt", "CORE-LICENSE.txt", "THREE-LICENSE.txt"))
    script = "const files = " + json.dumps(bundle, ensure_ascii=False).replace("<", "\\u003c") + ";\n" + r"""
const url = name => URL.createObjectURL(new Blob([files[name]], {
  type: name.endsWith(".js") ? "text/javascript" : "text/plain;charset=utf-8"
}));
document.querySelector('a[href="NOTICE.txt"]').href = url("NOTICE.txt");
files["world.js"] = files["world.js"].replace("./three.module.min.js", url("three.module.min.js"));
for (const name of ["presets.js", "draw.js", "bench.js", "world.js"]) {
  files["app.js"] = files["app.js"].replace("./" + name, url(name));
}
window.offlineWorker = url("worker.js");
import(url("app.js"));
"""
    page = source("index.html").replace('<link rel="stylesheet" href="style.css">',
                                        "<style>" + source("style.css") + "</style>")
    page = page.replace("mark.svg", "data:image/svg+xml;base64," + encoded("mark.svg"))
    page = page.replace('<script type="module" src="app.js"></script>',
                        '<script type="module">' + script + '</script>')
    page = page.replace('<a id="offline" ', '<a hidden id="offline" ', 1)
    with ZipFile(site / "SmartCar-Offline.zip", "w", ZIP_DEFLATED) as archive:
        archive.writestr("SmartCar-Offline.html", page)
