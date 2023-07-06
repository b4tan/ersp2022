const form = document.getElementById("uploadForm");
const file = document.getElementById("uploadFile");

function checkNoFile() {
  if (file.value === "") {
    Swal.fire({ icon: "error", text: "No file!" });
    throw new Error("No file!");
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();

  checkNoFile();
  let formData = new FormData(form);

  fetch("/upload", {
    method: "POST",
    body: formData,
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.success !== undefined) {
          window.location.href = "/annotate_page";
      } else {
        Swal.fire({ icon: "error", text: data.error });
      }
    })
    .catch((error) => {
      console.log(error);
      Swal.fire({ icon: "error", text: "Couldn't upload file!" });
    });
});
