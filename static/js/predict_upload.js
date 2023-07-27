var addButton = document.getElementById('addButton');
var textElementsDiv = document.getElementById('textElements');

addButton.addEventListener('click', function () {
    var textElementDiv = document.createElement('div');
    var input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Add your question here!';
    var deleteButton = document.createElement('button');
    deleteButton.classList.add('deleteButton');
    var icon = document.createElement("i");
    icon.className = "fas fa-trash";
    deleteButton.appendChild(icon);

    deleteButton.addEventListener('click', function () {
        textElementDiv.remove();
    });

    textElementDiv.appendChild(input);
    textElementDiv.appendChild(deleteButton);
    textElementsDiv.appendChild(textElementDiv);
});


const fileInput = document.getElementById('fileInput');
const fileText = document.querySelector('#fileNameLabel span');

fileInput.addEventListener('change', function () {
    const files = fileInput.files;
    if (files.length > 0) {
        fileText.innerText = files[0].name;
    } else {
        fileText.innerText = 'PDF or ZIP';
    }
});
