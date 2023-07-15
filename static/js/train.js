var options = {
    valueNames: ['username', 'datetime', 'num_docs']
};
var myList = new List('selectionTable', options);

const selectAllCheckbox = document.getElementById('selectAll');
const checkboxes = document.querySelectorAll('#selectionTable tbody input[type="checkbox"]');

selectAllCheckbox.addEventListener('change', function () {
    checkboxes.forEach(function (checkbox) {
        checkbox.checked = selectAllCheckbox.checked;
    });
});
checkboxes.forEach(function (checkbox) {
    checkbox.addEventListener('change', function () {
        // Check if all other checkboxes are checked
        var allChecked = Array.from(checkboxes).every(function (checkbox) {
            return checkbox.checked;
        });
        // Mark "select all" checkbox accordingly
        selectAllCheckbox.checked = allChecked;
    });
});
