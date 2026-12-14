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
            $(`<div class="alert alert--orange" role="alert">
                <div>
                    <p class="alert__text">
                        Oops, there was an error! Make sure ArchivesSpace is running and your credentials are correct.
                    </p>
                </div>
            </div>`).insertAfter(".header");
        }
    });
}

// Concatenates data into HTML table row
function makeRow(container) {
    const cubicFeet = ((container['height'] * container['width'] * container['depth']) / 1728)
        .toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})
    const preferredClass = ${PREFERRED_CONTAINERS}.includes(container["uri"]) ? 'preferred' : null
    const inputId = container['uri'].split('/').slice(-1)
    const row = `<tr class="${preferredClass}">
                    <td class="input">
                        <input class="count" type="number" min="0" id="${inputId}">
                    </td>
                    <td>${container['name']}</td>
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
        let minHeight = parseInt($('#height').val(), 10);
        let minWidth = parseInt($('#width').val(), 10);
        let minDepth = parseInt($('#depth').val(), 10);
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

// Calculates total cubic feet
function calculate() {
    var totalCubicFeet = parseFloat('0.0')
    $('.count').each(function(i, obj) {
        cubicFeet = parseFloat($(obj).parents('tr').children('td').last().text());
        totalCubicFeet += (obj.value * cubicFeet)
    });
    $('#total-cubic-feet').text(
        totalCubicFeet.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}))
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
        "paging": false, // removes paging
        "sDom": "lrti", // disables the search box
        fixedHeader: true
    });

    // hide the loading gif
    $("#loading").hide();

    // show the completed table
    $("#results").fadeIn();
    $("#clear-count").show()

    table.draw();

  // Event listener to redraw on search input
  $('#height, #width, #depth').keyup( function() {
      table.draw();
  } );

  // Cubic footage calculator functions
  $('.count').on('input change', function(){
    calculate()
  });

  $('#clear-count').on('click', function(){
    $('.count').val("");
    $('#total-cubic-feet').text(0);
  });
});
