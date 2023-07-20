var pdfjsLib = window["pdfjs-dist/build/pdf"];
pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.8.162/pdf.worker.min.js";

let currentDoc = null;
let numPages = 0;
let currentIndex = 0;
let pdfName = null;
let pdfAnswers = null;
let pdfQuestions = null;
let numEntry = 0;
let currEntryElement = null;

let pdfContainer = document.getElementById("pdfContainer");
let prevButton = document.getElementById("prevButton");
let nextButton = document.getElementById("nextButton");
let fileName = document.getElementById("fileName");
let addEntryButton = document.getElementById("addEntryButton");
let entryContainer = document.getElementById("entryContainer");

window.onload = async function () {
  await renderAnnotatePage();
  window.addEventListener("resize", debounce(renderAllPages, 100));
  prevButton.addEventListener("click", prevPDF);
  nextButton.addEventListener("click", nextPDF);

  // Add event listeners to the buttons
  addEntryButton.addEventListener("click", addEntry);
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
        pdfName = data.filename;
        // This is a list of the answers that already existed in db
        pdfAnswers = data.answer;
        // This is a list of the questions that already existed in db
        pdfQuestions = data.question;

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
  fileName.innerHTML = pdfName;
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
      // canvas.style.display = "block";
      canvas.height = scaledViewport.height;
      canvas.width = scaledViewport.width;
      // canvas.style.paddingBottom = "10px";
      pageContainer.appendChild(canvas);

      const renderContext = {
        canvasContext: canvas.getContext("2d"),
        viewport: scaledViewport,
      };

      let renderTask = page.render(renderContext);

      renderTask.promise.then(() => {
        return page.getTextContent();
      }).then((textContent) => {

        const textLayerDiv = document.createElement("div");
        textLayerDiv.className = "textLayer";
        textLayerDiv.style.position = "absolute";
        textLayerDiv.style.left = canvas.offsetLeft + "px";
        textLayerDiv.style.top = canvas.offsetTop + "px";
        textLayerDiv.style.height = canvas.offsetHeight + "px";
        textLayerDiv.style.width = canvas.offsetWidth + "px";
        pageContainer.appendChild(textLayerDiv);
      
        pdfjsLib.renderTextLayer({
          textContentSource: textContent,
          container: textLayerDiv,
          viewport: scaledViewport
        });
      });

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

// Function to handle the addition of a new entry
function addEntry() {
  if (!checkCurrEntryFilled()) {
    return;
  }

  numEntry++; // Increment numEntry counter

  // Create a new entry div
  const entryDiv = document.createElement("div");
  entryDiv.id = "entry-" + numEntry;
  entryDiv.className = "entry flex flex-row mb-4 gap-1 w-full";

  // Create the input field for the question
  const questionInput = document.createElement("input");
  questionInput.type = "text";
  questionInput.id = "questionBox-" + numEntry;
  questionInput.className =
    "border border-gray-300 p-2 bg-white placeholder-gray-500 flex-grow";
  questionInput.placeholder = "Input your question";

  // Create the answer box
  const answerBox = document.createElement("div");
  answerBox.id = "answerBox-" + numEntry;
  answerBox.className =
    "border border-gray-300 p-2 bg-white text-gray-500 flex-grow";
  answerBox.textContent = "Highlight the answer";

  // Create the redo highlight button
  const redoHighlightButton = document.createElement("button");
  redoHighlightButton.id = "redoHighlightButton-" + numEntry;
  redoHighlightButton.className =
    "redoHighlightButton bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-2 rounded";
  const redoHighlightIcon = document.createElement("i");
  redoHighlightIcon.className = "fas fa-pen-to-square";
  redoHighlightButton.appendChild(redoHighlightIcon);

  // Create the delete entry button
  const deleteEntryButton = document.createElement("button");
  deleteEntryButton.id = "deleteEntryButton-" + numEntry;
  deleteEntryButton.className =
    "deleteEntryButton bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-2 rounded";
  const deleteEntryIcon = document.createElement("i");
  deleteEntryIcon.className = "fas fa-trash";
  deleteEntryButton.appendChild(deleteEntryIcon);

  deleteEntryButton.onclick = function () {
    deleteEntry(entryDiv);
  };

  // Append the elements to the entry div
  entryDiv.appendChild(questionInput);
  entryDiv.appendChild(answerBox);
  entryDiv.appendChild(redoHighlightButton);
  entryDiv.appendChild(deleteEntryButton);

  if (currEntryElement) {
    unselectEntry(currEntryElement);
  }

  currEntryElement = entryDiv;

  selectEntry(currEntryElement);

  // Get the entry container div and append the new entry div
  entryContainer.insertBefore(entryDiv, entryContainer.lastElementChild);
}

// Function to handle the deletion of an entry
function deleteEntry(entryDiv) {
  entryDiv.remove(); // Remove the entry div
  numEntry--; // Decrement numEntry counter
}

// Function to check if the last entry question and answer field is filled
function checkCurrEntryFilled() {
  if (currEntryElement == null) {
    return true;
  }

  const questionInput = currEntryElement.querySelector("input");
  const answerBox = currEntryElement.querySelector("div");

  if (
    questionInput.value == "" ||
    answerBox.textContent == "Highlight the answer"
  ) {
    Swal.fire({
      icon: "error",
      title: "Oops...",
      text: "Please fill up the current entry before adding a new one!",
    });
    return false;
  } else {
    return true;
  }
}

// Highlighting of selected entryElement
function selectEntry(entryElement) {
  entryElement.classList.add(
    "ring-4",
    "ring-blue-500",
    "animate-ring",
    "rounded-lg"
  );
}

// Unhighlighting of selected entryElement
function unselectEntry(entryElement) {
  entryElement.classList.remove(
    "ring-4",
    "ring-blue-500",
    "animate-ring",
    "rounded-lg"
  );
}
