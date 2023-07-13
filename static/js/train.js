var options = {
    valueNames: ['session_id', 'username', 'datetime', 'num_docs'] // Add class names for each column
};
var myList = new List('selectionTable', options);


document.addEventListener('DOMContentLoaded', function () {

    const selectAllCheckbox = document.getElementById('selectAll');

    console.log(selectAllCheckbox);

    selectAllCheckbox.addEventListener('change', function () {
        console.log('selectallchange');
        var checkboxes = document.querySelectorAll('#selectionTable tbody input[type="checkbox"]');
        checkboxes.forEach(function (checkbox) {
            console.log(checkbox);
            checkbox.checked = selectAllCheckbox.checked;
        });
    });
});