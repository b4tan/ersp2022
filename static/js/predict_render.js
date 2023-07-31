const bruh = {
    "Who is the supervisor the intern will report to?": {
        "top0": {
            "text": "Subhro Roy",
            "page_num": 0,
            "color": [
                162,
                196,
                201
            ]
        }
    },
    "What is the intern's salary or hourly rate?": {
        "top0": {
            "text": "$122,136.00",
            "page_num": 0,
            "color": [
                182,
                215,
                168
            ]
        }
    }
}

function updatePredictionTable(prediction) {
    const table_body = document.querySelector("tbody");
    const template = document.getElementById("row-template");

    for (const question in prediction) {
        console.log(question);
        const row = template.content.cloneNode(true);
        const cols = row.querySelectorAll('td');
        const color = prediction[question]["top0"]["color"];
        cols[0].textContent = question;
        cols[0].style.setProperty('--highlight-color', `rgb(${color[0]}, ${color[1]}, ${color[2]})`);
        cols[1].textContent = prediction[question]["top0"]["text"];
        table_body.appendChild(row);
    }
}

updatePredictionTable(bruh);