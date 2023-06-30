const form = document.getElementById('uploadForm');
const file = document.getElementById('uploadPDF');

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if(file.value === '') {
        Swal.fire({icon: 'error', text: 'No file!'});
        return;
    }
    if(!file.files[0].name.endsWith('.pdf') &&
       !file.files[0].name.endsWith('.zip')) {
        Swal.fire({icon: 'error', text: 'Wrong file type!'});
        return;
    }

    console.log(form)
    const formData = new FormData(form);
    const response = await fetch('/annotate', {
        method: 'POST',
        body: formData
    });

    console.log(formData)
    
    if (!(response.status === 200)) {
        const errorResponse = await response.json();
        const errorMessage = errorResponse.error;
        Swal.fire({icon: 'error', text: errorMessage});
        return;
    }

    let canvas = document.getElementById('pdfCanvas');
    let pdfURL = '../static/test/3_Redacted.pdf';
    let pageNumber = 1; // Page number to render
    let textSelection = { start: null, end: null };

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
    });

    return;

});

/*
Alex's Notes:
You upload the file, it processes for a bit, and then shows
you your file(s). Await makes sense because you can't show
anything until your backend is done. Backend might also have
to redirect to like a 'render' page. Also means that we'll
have a cache on the backend for files. Once it's loaded,
have to figure out the selection stuff and then send
to backend. I think the selection will be an estimation, 
which the backend will use to identify. Or we can simply
expand the selection until it is unique? Oh but then we'd
have to unexpand the selection which will take additional
data. Maybe we just return the selected text itself and
like a first, second, third, with the last resort fallback
being string matching.
*/