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
let entryTemplate = document.getElementById("entryTemplate");

window.onload = async function () {
  await renderAnnotatePage();
  window.addEventListener("resize", debounce(renderAllPages, 100));
  prevButton.addEventListener("click", prevPDF);
  nextButton.addEventListener("click", nextPDF);

  // Add event listeners to the buttons
  addEntryButton.addEventListener("click", addEntry);

  // Highlight the selected text when clicking on the "Highlight the answer" box
  pdfContainer.addEventListener("click", function (event) {
    const target = event.target;
    if (target && target.classList.contains("selected-answer")) {
      HighlightSelectedText(target.parentNode);
    }
  });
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

      pageContainer.style.setProperty("--scale-factor", scale);

      const canvas = document.createElement("canvas");
      canvas.height = scaledViewport.height;
      canvas.width = scaledViewport.width;
      pageContainer.appendChild(canvas);

      const renderContext = {
        canvasContext: canvas.getContext("2d"),
        viewport: scaledViewport,
      };

      page.render(renderContext).promise.then(() => {
        return page.getTextContent();
      }).then((textContent) => {

        const textLayerDiv = document.createElement("div");
        textLayerDiv.className = "textLayer";
        pageContainer.appendChild(textLayerDiv);

        pdfjsLib.renderTextLayer({
          textContent: textContent,
          container: textLayerDiv,
          viewport: scaledViewport,
          textDivs: [],
        });

        // Attach event listener to the textLayerDiv
        textLayerDiv.addEventListener("mouseup", () => {
          HighlightSelectedText(textLayerDiv, page);
        });
      });

    });
  } else {
    pdfContainer
      .querySelector(`.page-container[data-page-number="${pageNumber}"]`)
      .scrollIntoView();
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

      pageContainer.style.setProperty("--scale-factor", scale);

      const canvas = document.createElement("canvas");
      canvas.height = scaledViewport.height;
      canvas.width = scaledViewport.width;
      pageContainer.appendChild(canvas);

      const renderContext = {
        canvasContext: canvas.getContext("2d"),
        viewport: scaledViewport,
      };

      page.render(renderContext).promise.then(() => {
        return page.getTextContent();
      }).then((textContent) => {

        const textLayerDiv = document.createElement("div");
        textLayerDiv.className = "textLayer";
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

  const entryDivTemplate = entryTemplate.content.cloneNode(true);
  entryContainer.insertBefore(
    entryDivTemplate,
    entryContainer.lastElementChild
  );

  const entryDiv = entryContainer.lastElementChild.previousElementSibling;

  const deleteEntryButton = entryDiv.lastElementChild;

  deleteEntryButton.onclick = function () {
    deleteEntry(entryDiv);
  };

  selectEntry(entryDiv);

  // Add a listener to wait for the pages to be fully loaded before highlighting the selected text
  window.PDFViewerApplication.pdfViewer.eventBus.on("pagesloaded", function () {
    // Highlight selected text and display it in the answer box
    HighlightSelectedText(entryDiv);
  });
  const answerBox = entryDiv.querySelector(".selected-answer");
  answerBox.addEventListener("click", function () {
    HighlightSelectedText(entryDiv);
  });
}

function HighlightSelectedText(textLayerDiv) {
  const pageIndex = window.PDFViewerApplication.pdfViewer.currentPageNumber - 1;
  const page = window.PDFViewerApplication.pdfViewer.pages[pageIndex];
  const pageElement = page.canvas.parentElement;
  const selectionRects = window.getSelection().getRangeAt(0).getClientRects();
  const viewport = page.viewport;
  let selectedText = "";

  // Clear previously highlighted elements
  const highlightedElements = pageElement.querySelectorAll(".highlighted-text");
  highlightedElements.forEach((element) => element.remove());

  for (let i = 0; i < selectionRects.length; i++) {
    const r = selectionRects[i];
    const rect = viewport.convertToPdfPoint(
      r.left - pageElement.offsetLeft,
      r.top - pageElement.offsetTop
    ).concat(
      viewport.convertToPdfPoint(
        r.right - pageElement.offsetLeft,
        r.bottom - pageElement.offsetTop
      )
    );
    const bounds = viewport.convertToViewportRectangle(rect);

    if (i % 2 === 0) {
      const el = document.createElement("div");
      el.setAttribute(
        "style",
        "position: absolute; background-color: rgba(255, 255, 51, 0.3);" +
          "left:" +
          Math.min(bounds[0], bounds[2]) +
          "px; top:" +
          Math.min(bounds[1], bounds[3]) +
          "px;" +
          "width:" +
          Math.abs(bounds[0] - bounds[2]) +
          "px; height:" +
          Math.abs(bounds[1] - bounds[3]) +
          "px;"
      );
      el.classList.add("highlighted-text");
      pageElement.appendChild(el);
      selectedText += getSelectedTextFromCoords(rect, pageIndex);
    }
  }

  // Display the selected text in the answer box of the current entry
  const answerBox = textLayerDiv.querySelector(".selected-answer");
  answerBox.textContent = selectedText; // Update the answer box content with selected text
}

function getSelectedTextFromCoords(rect, pageIndex) {
  const page = window.PDFViewerApplication.pdfViewer.pages[pageIndex];
  const viewport = page.viewport;
  const selection = new Set();

  for (let i = 0; i < page.textLayerBuilder.textLayerDivs.length; i++) {
    const textLayerDiv = page.textLayerBuilder.textLayerDivs[i];
    const textElements = textLayerDiv.querySelectorAll("div");

    for (let j = 0; j < textElements.length; j++) {
      const textElement = textElements[j];
      const bounds = viewport.convertToPdfRectangle(textElement.getBoundingClientRect());
      const [left, top, right, bottom] = bounds;

      if (
        (left >= rect[0] && top >= rect[1] && right <= rect[2] && bottom <= rect[3]) ||
        (left <= rect[0] && top <= rect[1] && right >= rect[2] && bottom >= rect[3])
      ) {
        selection.add(textElement.textContent.trim());
      }
    }
  }

  return Array.from(selection).join(" ");
}

// Function to handle the deletion of an entry
function deleteEntry(entryDiv) {
  entryDiv.remove(); // Remove the entry div
  numEntry--; // Decrement numEntry counter
  if(numEntry == 0){
    currEntryElement = null;
  }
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
  if (currEntryElement != null) {
    unselectEntry(currEntryElement);
  }
  currEntryElement = entryElement;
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
