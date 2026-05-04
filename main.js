
function openModal(id = "modal") {
    document.getElementById(id).style.display = "flex";
}

function closeModal(id = "modal") {
    document.getElementById(id).style.display = "none";
}

// Close modal when clicking outside content
window.onclick = function(event) {
    const modal = document.getElementById("modal");
    if (event.target == modal) {
        modal.style.display = "none";
    }
}


const ctx = document.getElementById('analyticsChart');
if(ctx) {
    new Chart(ctx, {
        type: 'line', // Changed to line for a more 'SaaS' look
        data: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            datasets: [{
                label: 'Applications Received',
                data: [15, 45, 30, 85],
                borderColor: '#2563eb',
                tension: 0.4,
                fill: true,
                backgroundColor: 'rgba(37, 99, 235, 0.1)'
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } }
        }
    });
}