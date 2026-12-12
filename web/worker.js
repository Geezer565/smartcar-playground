async function boot() {
  if (!self.offlineRoot) importScripts("./runtime/pyodide.js");
  const [py, response] = await Promise.all([
    loadPyodide({indexURL: self.offlineRoot || new URL("runtime/", location.href).href}),
    fetch("kit.zip")
  ]);
  if (!response.ok) throw new Error(response.status);
  py.unpackArchive(await response.arrayBuffer(), "zip");
  const dispatch = py.runPython("from bridge import dispatch\ndispatch");
  onmessage = ({data: {id, action, payload}}) => {
    const result = JSON.parse(dispatch(action, JSON.stringify(payload)));
    postMessage({id, action, result});
  };
  postMessage({action:"boot"});
}
boot().catch(error => postMessage({error:String(error)}));
