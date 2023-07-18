var options = {
    valueNames: ['model_id', 'architecture', 'username', 'datetime']
};
var myList = new List('selectionTable', options);

const tbody = document.querySelector('tbody');
const observer = new MutationObserver(() => {
  updateSelectButtonState();
});
const config = { childList: true };
observer.observe(tbody, config);

const tableBody = document.getElementById('table-body');
const selectButton = document.getElementById('model-select');
tableBody.addEventListener('change', () => {
  updateSelectButtonState();
});

function updateSelectButtonState() {
  if (document.querySelector('input[name="model_id"]:checked')) {
    selectButton.disabled = false;
  } else {
    selectButton.disabled = true;
  }
}