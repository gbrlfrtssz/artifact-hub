// For projects made as Claude artifacts: outside Claude there is no download service, so files are saved by the browser.
// AI and account storage stay off; the projects keep their data in this browser.
if (!window.claude) window.claude = { use: async (name) => name !== 'downloads' ? null : { save: async ({ filename, data }) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
} } };
