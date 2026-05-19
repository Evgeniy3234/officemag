document.addEventListener("DOMContentLoaded", () => {
    const container = document.querySelector('.showcase-grid');
    const cards = document.querySelectorAll('.product-card');

    // Настраиваем наблюдатель
    const observerOptions = {
        root: container,       // Следим относительно нашего скролл-контейнера
        threshold: 0.95        // Если карточка видна на 95% и более — она активна
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            // entry.isIntersecting возвращает true, если элемент прошел порог threshold
            if (entry.isIntersecting) {
                entry.target.classList.remove('is-faded');
            } else {
                entry.target.classList.add('is-faded');
            }
        });
    }, observerOptions);

    // Запускаем слежение за каждой карточкой
    cards.forEach(card => observer.observe(card));
});