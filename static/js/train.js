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

function trainModel() {
    // Validate model selection
    const dropdown = document.getElementById("model-dropdown");
    const modelChoice = dropdown.value;

    if (modelChoice === "") {
        Swal.fire({ icon: "error", text: "Please choose a model architecture!" });
        return;
    }

    const selectedSessions = [];
    const selectedBoxes = document.querySelectorAll('#selectionTable tbody input[type="checkbox"]:checked');
    selectedBoxes.forEach((selection) => {
        const session_id = selection.dataset.session;
        selectedSessions.push(session_id);
    });

    if (!selectedSessions.length) {
        Swal.fire({ icon: "error", text: "Please select some annotations!" });
        return;
    }
    const data = {
        session_ids: selectedSessions,
        model_id: "DAFUQ",
        architecture: modelChoice
    };

    console.log(data);

    // fetch('/train', {
    //     method: 'POST',
    //     headers: {
    //         'Content-Type': 'application/json'
    //     },
    //     body: JSON.stringify(data)
    // })
    //     .then(response => response.json())
    //     .then(data => {
    //         // Handle the response data
    //         console.log(data);
    //     })
    //     .catch(error => {
    //         // Handle any errors
    //         console.error(error);
    //     });

}
