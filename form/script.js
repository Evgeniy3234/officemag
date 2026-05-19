const form = document.querySelector('.main-form');

form.addEventListener('submit', (event) => {
    event.preventDefault();
    console.log('Отправка формы');
});