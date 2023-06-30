// Initialize variables
let canvas = document.getElementById('pdfViewer');
let pdfURL = '../static/test/3_Redacted.pdf';
let pageNumber = 1; // Page number to render
let textSelection = { start: null, end: null }; // Store text selection

// Load the PDF document
pdfjsLib.getDocument(pdfURL).promise.then(function (pdfDoc) {
  // Fetch the desired page
  return pdfDoc.getPage(pageNumber);
}).then(function (page) {
  // Set up canvas context
  let context = canvas.getContext('2d');
  let viewport = page.getViewport({ scale: 1.3 });
  canvas.width = viewport.width;
  canvas.height = viewport.height;

  // Render the page onto the canvas
  page.render({
    canvasContext: context,
    viewport: viewport
  });

  // Handle mouse events
  canvas.addEventListener('mousedown', handleMouseDown);
  canvas.addEventListener('mouseup', handleMouseUp);
  canvas.addEventListener('mousemove', handleMouseMove);

  // Function to handle mouse down event
  function handleMouseDown(event) {
    let x = event.clientX - canvas.getBoundingClientRect().left;
    let y = event.clientY - canvas.getBoundingClientRect().top;
    let textLayer = document.querySelector('.textLayer');
    let textDivs = textLayer.getElementsByClassName('textLayer-text');

    // Find the start index of the selected text
    for (let i = 0; i < textDivs.length; i++) {
      let div = textDivs[i];
      let divBounds = div.getBoundingClientRect();

      if (x >= divBounds.left && x <= divBounds.right &&
          y >= divBounds.top && y <= divBounds.bottom) {
        let textContent = div.textContent;
        let startIndex = textContent.indexOf(event.target.textContent);
        textSelection.start = startIndex;
        break;
      }
    }
  }

  // Function to handle mouse up event
  function handleMouseUp(event) {
    let x = event.clientX - canvas.getBoundingClientRect().left;
    let y = event.clientY - canvas.getBoundingClientRect().top;
    let textLayer = document.querySelector('.textLayer');
    let textDivs = textLayer.getElementsByClassName('textLayer-text');

    // Find the end index of the selected text
    for (let i = 0; i < textDivs.length; i++) {
      let div = textDivs[i];
      let divBounds = div.getBoundingClientRect();

      if (x >= divBounds.left && x <= divBounds.right &&
          y >= divBounds.top && y <= divBounds.bottom) {
        let textContent = div.textContent;
        let endIndex = textContent.indexOf(event.target.textContent) + event.target.textContent.length;
        textSelection.end = endIndex;
        break;
      }
    }

    // Highlight the selected text
    let context = canvas.getContext('2d');
    context.fillStyle = 'rgba(255, 255, 0, 0.5)'; // Yellow with opacity
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'destination-over'; // Move highlight below text

    // Save the highlighted text and start index
    let highlightedText = getSelectedText();
    let startIndex = textSelection.start;

    // Display the highlighted text in the input field
    let answerInput = document.getElementById('answer');
    answerInput.value = highlightedText;
    answerInput.dataset.startIndex = startIndex;
  }

  // Function to handle mouse movement (for cursor style change)
  function handleMouseMove(event) {
    let x = event.clientX - canvas.getBoundingClientRect().left;
    let y = event.clientY - canvas.getBoundingClientRect().top;
    let textLayer = document.querySelector('.textLayer');
    let textDivs = textLayer.getElementsByClassName('textLayer-text');

    // Check if the mouse is inside any text div
    let isInsideText = false;
    for (let i = 0; i < textDivs.length; i++) {
      let divBounds = textDivs[i].getBoundingClientRect();
      if (x >= divBounds.left && x <= divBounds.right &&
          y >= divBounds.top && y <= divBounds.bottom) {
        isInsideText = true;
        break;
      }
    }

    // Set the cursor style based on whether the mouse is inside text or not
    if (isInsideText) {
      canvas.style.cursor = 'text';
    } else {
      canvas.style.cursor = 'default';
    }
  }

  // Function to get the selected text
  function getSelectedText() {
    let textLayer = document.querySelector('.textLayer');
    let textDivs = textLayer.getElementsByClassName('textLayer-text');
    let selectedText = '';

    for (let i = 0; i < textDivs.length; i++) {
      let div = textDivs[i];
      let textContent = div.textContent;

      if (textSelection.start !== null && textSelection.end !== null) {
        if (i === 0) {
          selectedText += textContent.slice(textSelection.start);
        } else if (i === textDivs.length - 1) {
          selectedText += textContent.slice(0, textSelection.end);
        } else {
          selectedText += textContent;
        }
      }
    }

    return selectedText;
  }
}).catch(function (error) {
  console.error('Error: ' + error);
});
