var pdfjsLib = window["pdfjs-dist/build/pdf"];
pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.7.107/pdf.worker.min.js";

let currentDoc = null;
let numPages = 0;
let currentIndex = 0;

let pdfContainer = document.getElementById("pdfContainer");
let prevButton = document.getElementById("prevButton");
let nextButton = document.getElementById("nextButton");

window.onload = async function () {
  await renderAnnotatePage();
  window.addEventListener('resize', debounce(renderAllPages, 100));
  prevButton.addEventListener("click", prevPDF);
  nextButton.addEventListener("click", nextPDF);
};

async function renderAnnotatePage() {
  if (currentIndex === 0) {
    prevButton.style.display = "none";
  } else {
    prevButton.style.display = "inline-block";
  }
  const pdfLoaded = await getPDF(currentIndex);
  if (pdfLoaded) {
    renderAllPages();
  } else {
    Swal.fire({
      icon: "error",
      text: "PDF " + currentIndex + " couldn't be found.",
    });
    throw new Error("PDF " + currentIndex + " couldn't be found.");
  }
}

function getPDF(index) {
  return new Promise((resolve) => {
    fetch(`/annotate/${index}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(response.json.error);
        }
        return response.json();
      })
      .then((data) => {   
        const pdfBytes = atob(data.pdf_bytes);
        // You can use this to show PDF's filename!
        const pdfName = data.filename;
        // This is a list of the answers that already existed in db
        const pdfAnswers = data.answer;
        // This is a list of the questions that already existed in db
        const pdfQuestions = data.question;

        console.log(pdfName);
        console.log(pdfAnswers);
        console.log(pdfQuestions);

        pdfjsLib.getDocument({ data: pdfBytes }).promise.then((pdf) => {
          currentDoc = pdf;
          numPages = pdf.numPages;
          resolve(true);
        });
      })
      .catch((error) => {
        console.log(error);
        resolve(false);
      });
  });
}

function renderAllPages() {
  pdfContainer.innerHTML = "";
  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    renderPage(pageNum);
  }
}

function renderPage(pageNumber) {
  if (
    !pdfContainer.querySelector(
      `.page-container[data-page-number="${pageNumber}"]`
    )
  ) {
    const pageContainer = document.createElement("div");
    pageContainer.classList.add("page-container");
    pageContainer.dataset.pageNumber = pageNumber;
    pdfContainer.appendChild(pageContainer);

    currentDoc.getPage(pageNumber).then(function (page) {
      // Viewport just gets dimensions of source PDF
      const viewport = page.getViewport({ scale: 1 });

      // Calculate the scale based on the panel width and the page width
      const panelWidth = pdfContainer.offsetWidth;
      const scale = panelWidth / viewport.width;

      const scaledViewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.style.display = "block";
      canvas.height = scaledViewport.height;
      canvas.width = scaledViewport.width;
      canvas.style.paddingBottom = "10px";
      pageContainer.appendChild(canvas);

      const renderContext = {
        canvasContext: canvas.getContext("2d"),
        viewport: scaledViewport,
      };
      page.render(renderContext).promise;
    });
  } else {
    pdfContainer
      .querySelector(`.page-container[data-page-number="${pageNumber}"]`)
      .scrollIntoView();
  }
}

function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

function push_annotations(index) {
  return fetch(`/annotate/${index}`, {
    method: "POST",
  })
    .then((response) => {
      if (!response.ok) {
        return response.json().then((data) => {
          throw new Error(data.error);
        });
      }
      return response.json();
    })
    .catch((error) => {
      Swal.fire({ icon: "error", text: error.message });
    });
}

async function prevPDF() {
  if (currentIndex > 0) {
    await push_annotations(currentIndex);
    currentIndex--;
    await renderAnnotatePage();
  }
}

async function nextPDF() {
  try {
    await push_annotations(currentIndex);
    currentIndex++;
    await renderAnnotatePage();
  } catch (error) {
    currentIndex--;
    Swal.fire({
      title: "There are no more PDFs to annotate.",
      showDenyButton: true,
      confirmButtonText: "Continue",
      denyButtonText: "Home",
    }).then((result) => {
      if (result.isConfirmed) {
        console.log(error);
      } else if (result.isDenied) {
        window.location.href = "/";
      }
    });
  }
}
