var pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.7.107/pdf.worker.min.js';

const form = document.getElementById('uploadForm');
const file = document.getElementById('uploadFile');

let pdfContainer = null;
let currentDoc = null;
let currentIndex = 0;
let numPages = 0;

// helper functions

function checkNoFile() {
  if (file.value === '') {
      Swal.fire({ icon: 'error', text: 'No file!' });
      return error('No file!');
  }
}

async function checkResponse(response){
  if (!(response.status === 200)) {
      const errorResponse = await response.json();
      const errorMessage = errorResponse.error;
      Swal.fire({ icon: 'error', text: errorMessage});
      return error(errorMessage);
  }
}

function getPDF(index) {
  return new Promise((resolve, reject) => {
    fetch('/annotate/' + index)
      .then(response => {
        if (!response.ok) {
          throw new Error("Couldn't find PDF");
        }
        return response.json();
      })
      .then(data => {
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

        pdfjsLib.getDocument({ data: pdfBytes }).promise.then(pdf => {
          currentDoc = pdf;
          numPages = pdf.numPages;
          resolve(true);
        });
      })
      .catch(error => {
        console.log(error);
        resolve(false);
      });
  });
}

async function renderAnnotatePage(){
  const html = await fetch('/annotate').then(response => response.text());
  document.documentElement.innerHTML = html;

  pdfContainer = document.getElementById('pdfContainer');

  const pdfLoaded = await getPDF(currentIndex);

  if (pdfLoaded) {
    renderAllPages();
  }else{
    Swal.fire({icon: 'error', text: 'PDF ' + currentIndex + " couldn't be found."});
  }
}

function renderAllPages() {
  pdfContainer.innerHTML = '';
  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    renderPage(pageNum);
  }
}


function renderPage(pageNumber) {
  if (!pdfContainer.querySelector(`.page-container[data-page-number="${pageNumber}"]`)) {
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
          canvas.style.paddingBottom = '10px';
          pageContainer.appendChild(canvas);

          const renderContext = {
              canvasContext: canvas.getContext("2d"),
              viewport: scaledViewport,
          };
          page.render(renderContext).promise;
      });
  }
  else {
      pdfContainer.querySelector(`.page-container[data-page-number="${pageNumber}"]`).scrollIntoView();
  }
}

function debounce(func, wait) {
  let timeout;
  return function(...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// event handlers

async function onSubmit(event) {
  event.preventDefault();

  try {
    checkNoFile();

    const formData = new FormData(form);

    const response = await fetch('/annotate', {
        method: 'POST',
        body: formData
    });

    await checkResponse(response);
    
    await renderAnnotatePage();

    window.addEventListener('resize', debounce(renderAllPages, 100)); // resize the pdf render to look nicely in the panel
    
  } catch (error) {
    console.log(error);
  }
}

form.addEventListener('submit', onSubmit);
