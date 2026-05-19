// --- 1. НАСТРОЙКА СЦЕНЫ, КАМЕРЫ И РЕНДЕРА ---
const container = document.getElementById('switch-container');
const width = container.clientWidth;
const height = container.clientHeight;

const scene = new THREE.Scene();
// Ортографическая камера идеально подходит для 2.5D/интерфейсных элементов
const camera = new THREE.OrthographicCamera(-4, 4, 2.5, -2.5, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(width, height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// --- 2. ОСВЕЩЕНИЕ (Задает глубокий 3D-объем) ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(-2, 4, 4); // Свет падает сверху-слева, как в оригинале
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 15;
const d = 5;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

// Дополнительный мягкий блик снизу-справа для реалистичности пластика
const fillLight = new THREE.DirectionalLight(0xffffff, 0.2);
fillLight.position.set(3, -3, 2);
scene.add(fillLight);

// --- 3. СОЗДАНИЕ ГЕОМЕТРИИ ---

// Паз (капсула)
const slotWidth = 4.5;
const slotHeight = 2.4;
const slotShape = new THREE.Shape();
// Рисуем форму капсулы для выдавливания
slotShape.absarc(-slotWidth/2 + slotHeight/2, 0, slotHeight/2, Math.PI/2, -Math.PI/2, true);
slotShape.absarc(slotWidth/2 - slotHeight/2, 0, slotHeight/2, -Math.PI/2, Math.PI/2, true);

const extrudeSettings = { depth: 0.2, bevelEnabled: true, bevelSegments: 5, steps: 1, bevelSize: 0.1, bevelThickness: 0.1 };
const slotGeometry = new THREE.ExtrudeGeometry(slotShape, extrudeSettings);
slotGeometry.center();

// Кастомный материал паза с плавным изменением цвета фона
const slotMaterial = new THREE.MeshStandardMaterial({
    color: 0xd15151,
    roughness: 0.4,
    metalness: 0.1
});
const slotMesh = new THREE.Mesh(slotGeometry, slotMaterial);
slotMesh.receiveShadow = true;
scene.add(slotMesh);

// Белый ободок (рамка вокруг переключателя)
const frameShape = new THREE.Shape();
const fW = slotWidth + 0.4;
const fH = slotHeight + 0.4;
frameShape.absarc(-fW/2 + fH/2, 0, fH/2, Math.PI/2, -Math.PI/2, true);
frameShape.absarc(fW/2 - fH/2, 0, fH/2, -Math.PI/2, Math.PI/2, true);

const frameGeometry = new THREE.ExtrudeGeometry(frameShape, extrudeSettings);
frameGeometry.center();
const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.3 });
const frameMesh = new THREE.Mesh(frameGeometry, frameMaterial);
frameMesh.position.z = -0.15; // Смещаем чуть назад
scene.add(frameMesh);

// Создаем Шар
const ballRadius = 0.95;
const ballGeometry = new THREE.SphereGeometry(ballRadius, 64, 64);

// КАСТOМНЫЙ ШЕЙДЕР ДЛЯ ШАРА: Меняет цвет строго по координате X во время качения
const ballMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.2,
    metalness: 0.1
});

// Внедряем логику перелива цвета в стандартный материал Three.js
ballMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.ballX = { value: -1.05 };
    ballMaterial.userData.shader = shader; // Сохраняем ссылку для анимации

    // Передаем позицию X в вершинный шейдер
    shader.vertexShader = `
        varying vec3 vGlobalPosition;
        ${shader.vertexShader}
    `.replace(
        `#include <begin_vertex>`,
        `#include <begin_vertex>
         vGlobalPosition = (modelMatrix * vec4(position, 1.0)).xyz;`
    );

    // В фрагментном шейдере смешиваем цвета в зависимости от глобальной координаты X
    shader.fragmentShader = `
        varying vec3 vGlobalPosition;
        uniform float ballX;
        ${shader.fragmentShader}
    `.replace(
        `#include <color_fragment>`,
        `#include <color_fragment>
         // Границы паза: от -1.05 (красный) до 1.05 (зеленый)
         float factor = smoothstep(-0.8, 0.8, vGlobalPosition.x);
         vec3 redColor = vec3(1.0, 0.48, 0.48);   // #ff7b7b
         vec3 greenColor = vec3(0.48, 1.0, 0.61); // #7bff9d
         diffuseColor.rgb = mix(redColor, greenColor, factor);`
    );
};

const ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);
ballMesh.position.set(-1.05, 0, ballRadius - 0.1);
ballMesh.castShadow = true;
scene.add(ballMesh);

// --- 4. ЛОГИКА АНИМАЦИИ И ИНТЕРФЕЙСА ---
let isChecked = false;
let targetX = -1.05;
let currentX = -1.05;

// Цвета для заднего фона
const colorOff = new THREE.Color(0xd15151);
const colorOn = new THREE.Color(0x51d179);

container.addEventListener('click', () => {
    isChecked = !isChecked;
    targetX = isChecked ? 1.05 : -1.05;
});

// Функция плавного замедления (аналог cubic-bezier в JS)
function lerp(start, end, amt) {
    return (1 - amt) * start + amt * end;
}

// Главный цикл рендеринга
function animate() {
    requestAnimationFrame(animate);

    // Плавное перемещение шара к целевой точке (плавность качения)
    currentX = lerp(currentX, targetX, 0.12);
    ballMesh.position.x = currentX;

    // ЧЕСТНОЕ ВРАЩЕНИЕ: угол поворота зависит от пройденного пути по формуле (дистанция / радиус)
    ballMesh.rotation.y = currentX / ballRadius;
    ballMesh.rotation.z = -currentX / ballRadius;

    // Обновляем координату X в шейдере шара для изменения цвета в реальном времени
    if (ballMaterial.userData.shader) {
        ballMaterial.userData.shader.uniforms.ballX.value = currentX;
    }

    // Синхронно меняем цвет заднего паза
    const progress = (currentX - (-1.05)) / 2.1; // Переводим позицию в диапазон от 0 до 1
    slotMaterial.color.lerpColors(colorOff, colorOn, progress);

    renderer.render(scene, camera);
}

animate();

// Поддержка изменения размеров окна
window.addEventListener('resize', () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
});