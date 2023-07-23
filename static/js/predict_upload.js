var addButton = document.getElementById('addButton');
var textElementsDiv = document.getElementById('textElements');

addButton.addEventListener('click', function() {
  var textElementDiv = document.createElement('div');
  var input = document.createElement('input');
  input.type = 'text';
  var deleteButton = document.createElement('button');
  deleteButton.innerHTML = 'Delete';
  deleteButton.classList.add('deleteButton');
  
  deleteButton.addEventListener('click', function() {
    textElementDiv.remove();
  });
  
  textElementDiv.appendChild(input);
  textElementDiv.appendChild(deleteButton);
  textElementsDiv.appendChild(textElementDiv);
});