const form = document.getElementById('uploadForm');
const file = document.getElementById('uploadPDF');

var pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.7.107/pdf.worker.min.js';

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (file.value === '') {
        Swal.fire({ icon: 'error', text: 'No file!' });
        return;
    }
    if (!file.files[0].name.endsWith('.pdf') &&
        !file.files[0].name.endsWith('.zip')) {
        Swal.fire({ icon: 'error', text: 'Wrong file type!' });
        return;
    }
    const formData = new FormData(form);
    const response = await fetch('/annotate', {
        method: 'POST',
        body: formData
    });
    if (!(response.status === 200)) {
        const errorResponse = await response.json();
        const errorMessage = errorResponse.error;
        Swal.fire({ icon: 'error', text: errorMessage});
        return;
    }

    // Uploading was a success

    const pdfContainer = document.getElementById('pdfContainer')
    let currentDoc = null;
    let currentIndex = 0;

    function get_pdf(index) {
        return new Promise((resolve, reject) => {
            fetch('/annotate/' + index)
                .then(response => {
                    if (!response.ok) {
                        throw new Error("Couldn't find PDF");
                    }
                    return response.json();
                })
                .then(data => {
                    const pdf_bytes = atob(data.success);
                    pdfjsLib.getDocument({ data: pdf_bytes }).promise.then(pdf => {
                        pdfContainer.innerHTML = '';
                        currentDoc = pdf;
                        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                            renderPage(pageNum);
                        }
                    });
                    resolve(true);
                })
                .catch(error => {
                    resolve(false);
                });
        });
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
                const scaling = pdfContainer.offsetWidth / viewport.width;
                const scaledViewport = page.getViewport({ scale: scaling });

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

    // Render first PDF
    console.log('GET1');
    get_pdf(currentIndex)
        .then(result => {
            if (!result) {
                Swal.fire({icon: 'error', text: 'PDF ' + currentIndex + " couldn't be found."});
            }
        });

    // Button Handling
    const annotateBtn = document.getElementById("annotateBtn");
    annotateBtn.addEventListener("click", function () {
        push_annots(currentIndex);
    });

    function push_annots(index) {
        fetch('/annotate/' + index, {
            method: 'POST'
        })
            .then(response => {
                if (!(response.ok)) {
                    Swal.fire({icon: 'error', text: "Annotations couldn't be saved!"});
                    return;
                }
                return response.json();
            })
            .then(data => {
                // Move onto next PDF
                console.log('GET2')
                get_pdf(index + 1)
                    .then(result => {
                        if (result) {
                            currentIndex++;
                        }
                        else {
                            Swal.fire({icon: 'error', text: 'You have reach the last PDF!'})
                        }
                    })
            });
    }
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