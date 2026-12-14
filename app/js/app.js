// Gets data from ArchivesSpace
function getData(uri, list) {
    const parsedUri = uri.replace(/^(\/)/, '');
    const parsedBaseUrl = "${BASEURL}".replace(/\/+$/, '');
    $.ajax({
        type: "GET",
        dataType: "json",
        beforeSend: function(request) {
            request.setRequestHeader("X-ArchivesSpace-Session", "${API_TOKEN}");
        },
        url: `${parsedBaseUrl}/${parsedUri}`,
        success: function(data) {
            if (list) { // if the data that's returned is a list, iterate through it and get each item's data
                for (item of data) {
                    getData(`/container_profiles/${item}`, false);
                }
            } else { // otherwise, use the data returned to make a row
                makeRow(data);
            }
        },
        error: function (request, status, error)
        {
            // Insert into the existing role="alert" region so screen readers announce it.
            // Only show it once, even if several requests fail.
            const alerts = $('#alerts');
            if (alerts.is(':empty')) {
                alerts.html(`<div class="alert alert--orange">
                    <div>
                        <p class="alert__text">
                            Oops, there was an error! Make sure ArchivesSpace is running and your credentials are correct.
                        </p>
                    </div>
                </div>`);
            }
        }
    });
}

// Concatenates data into HTML table row
function makeRow(container) {
    const cubicFeet = ((container['height'] * container['width'] * container['depth']) / 1728)
        .toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})
    const isPreferred = ${PREFERRED_CONTAINERS}.includes(container["uri"])
    const inputId = container['uri'].split('/').slice(-1)
    // Screen readers read the emoji as "Preferred".
    const preferredMark = isPreferred
        ? '&nbsp;<span class="preferred-icon" role="img" aria-label="Preferred">&#x2705;</span>'
        : ''
    const row = `<tr${isPreferred ? ' class="preferred"' : ''}>
                    <td class="input">
                        <input class="count" type="number" min="0" id="${inputId}" aria-labelledby="count-heading box-${inputId}">
                    </td>
                    <th scope="row" id="box-${inputId}">${container['name']}${preferredMark}</th>
                    <td>${container['depth']}</td>
                    <td>${container['width']}</td>
                    <td>${container['height']}</td>
                    <td>${cubicFeet}</td>
                </tr>`
    $('#results tbody').append(row);
}

// Custom filtering function which will search data in column four between two values
$.fn.dataTable.ext.search.push(
    function(settings, data, dataIndex) {
        let minHeight = parseFloat($('#height').val());
        let minWidth = parseFloat($('#width').val());
        let minDepth = parseFloat($('#depth').val());
        let height = parseFloat(data[4]) || 0; // use data for the height column
        let width = parseFloat(data[3]) || 0; // use data for the width column
        let depth = parseFloat(data[2]) || 0; // use data for the depth column

        if ((isNaN(minHeight) && isNaN(minWidth) && isNaN(minDepth)) || // if all fields are empty
            (isNaN(minHeight) && isNaN(minWidth) && depth >= minDepth) || // if only one field has a value
            (isNaN(minHeight) && width >= minWidth && isNaN(minDepth)) ||
            (height >= minHeight && isNaN(minWidth) && isNaN(minDepth)) ||
            (isNaN(minHeight) && width >= minWidth && depth >= minDepth) || // if two fields have a value
            (height >= minHeight && isNaN(minWidth) && depth >= minDepth) ||
            (height >= minHeight && width >= minWidth && isNaN(minDepth)) ||
            (height >= minHeight && width >= minWidth && depth >= minDepth) // if all fields have a value
        ) {
            return true;
        }
        return false;
    }
);

// Delay after the last keystroke before updating results,
// so screen readers announce the result once instead of on every keystroke.
const ANNOUNCE_DELAY = 1000;

// Runs only after calls have stopped for `delay` milliseconds
function debounce(fn, delay) {
    let timer;
    return function() {
        clearTimeout(timer);
        timer = setTimeout(fn, delay);
    };
}

// All count inputs, including rows hidden by the dimension filter.
function countInputs() {
    return $($('#results').DataTable().rows().nodes()).find('.count');
}

// Calculates total cubic feet of every box counted, including rows hidden
// by the filter, so filtering to find another box doesn't drop earlier counts
function calculate() {
    var totalCubicFeet = parseFloat('0.0')
    countInputs().each(function(i, obj) {
        cubicFeet = parseFloat($(obj).parents('tr').children('td').last().text());
        totalCubicFeet += (obj.value * cubicFeet)
    });
    const total = totalCubicFeet.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
    // Only touch the live region when the total changes, to avoid repeat announcements
    if ($('#total-cubic-feet').text() !== total) {
        $('#total-cubic-feet').text(total);
    }
}

// this function executes when the DOM has loaded
$(document).ready(function() {
    // load the data
    getData('/container_profiles?all_ids=true', true);
});

// this function executes when all the AJAX requests have completed
$(document).ajaxStop(function() {
    // declare our table with options
    let table = $('#results').DataTable({
        "order": [
            [1, 'asc']
        ], // sets default sorts as title column, ascending
        // Count column is not sortable
        "columnDefs": [
            {"targets": 0, "orderable": false}
        ],
        "paging": false, // removes paging
        "sDom": "lrti", // disables the search box
        fixedHeader: true
    });

    // hide the loading gif
    $("#loading").hide();

    // show the completed table
    $("#results").fadeIn();
    $("#clear-count").show()
    $(".table-key").show()

    table.draw();

  // Redraw when a dimension changes (not on every keyup), once typing pauses.
  // The redraw updates DataTables' role="status" results count.
  $('#height, #width, #depth').on('input', debounce(function() {
      table.draw();
  }, ANNOUNCE_DELAY));

  // Cubic footage calculator functions
  $('.count').on('input', debounce(calculate, ANNOUNCE_DELAY));

  // Clear hidden rows, so old counts don't come back when the filter changes
  $('#clear-count').on('click', function(){
    countInputs().val("");
    calculate();
  });
});
