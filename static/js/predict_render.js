var pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

const pdfViewer = new PDFjsViewer($(".pdfjs-viewer"));

function getPDF(index) {
    fetch(`/predict/${index}`)
        .then(response => {
            if (response.ok) {
                return response.json();
            }
            else {
                console.log(response);
            }
        })
        .then((data) => {
            const pdfArray = Uint8Array.from(atob(data.pdf_bytes), (c) => c.charCodeAt(0));
            const filename = data.filename;
            const answers = data.answers;
            console.log(filename);
            console.log(answers);
            updatePredictionTable(answers);

            pdfViewer.loadDocument(pdfArray)
                .then(function () {
                    pdfViewer.setZoom("fit");
                });
        })
}

function updatePredictionTable(prediction) {
    const table_body = document.querySelector("tbody");

    // Clear the table body, previous contents are removed before adding new rows
    while (table_body.lastElementChild) {
        table_body.removeChild(table_body.lastElementChild);
    }

    const template = document.getElementById("row-template");
    for (const question in prediction) {
        console.log("question is " + question);
        const row = template.content.cloneNode(true);
        const cols = row.querySelectorAll('td');
        const row_tr = row.querySelector('tr');
        const color = prediction[question]["top0"]["color"];

        if (color.length > 0) {
            cols[0].style.setProperty('--highlight-color', `rgb(${color[0]}, ${color[1]}, ${color[2]})`);
            row_tr.style.setProperty('--highlight-color', `rgb(${color[0]}, ${color[1]}, ${color[2]})`);
        }

        cols[0].textContent = question;

        const ans = prediction[question]["top0"]["text"];
        cols[1].textContent = (ans.length == 0) ? "N/A" : ans
        table_body.appendChild(row);
    }
}


getPDF(0);