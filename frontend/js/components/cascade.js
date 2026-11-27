document.addEventListener('DOMContentLoaded', () => {
    window.initializeAcademicCascades?.(document);
});

window.initializeAcademicCascades = root => {
    root.querySelectorAll('[data-academic-cascade]').forEach(form => {
        if (form.dataset.academicCascadeInitialized === 'true') return;
        form.dataset.academicCascadeInitialized = 'true';
        void initializeAcademicCascade(form);
    });
};

async function initializeAcademicCascade(form) {
    const schoolSelect = form.querySelector('[data-academic-field="school"]');
    const courseSelect = form.querySelector('[data-academic-field="course"]');
    const yearSelect = form.querySelector('[data-academic-field="year"]');
    const subjectSelect = form.querySelector('[data-academic-field="subject"]');
    const structureStatus = form.querySelector('[data-academic-status]')
        || form.parentElement?.querySelector('[data-academic-status]');
    const submitButton = form.querySelector('[type="submit"]');

    if (!schoolSelect || !courseSelect || !yearSelect || !subjectSelect || !structureStatus) return;

    const translate = (key, fallback) => {
        const value = window.AppLanguage?.get(key);
        return value && value !== key ? value : fallback;
    };

    const isRecord = value => value !== null
        && typeof value === 'object'
        && !Array.isArray(value);

    function setStructureStatus(message, state = 'loading') {
        structureStatus.textContent = message;
        structureStatus.hidden = !message;
        structureStatus.dataset.state = state;
        structureStatus.setAttribute('role', state === 'error' ? 'alert' : 'status');
    }

    function resetSelect(select, placeholderKey, fallback) {
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.selected = true;
        placeholder.textContent = translate(placeholderKey, fallback);
        select.replaceChildren(placeholder);
        select.disabled = true;
    }

    function appendOptions(select, values) {
        values.forEach(value => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        });
    }

    resetSelect(courseSelect, 'opt-curso', 'Seleciona primeiro uma escola…');
    resetSelect(yearSelect, 'opt-ano', 'Seleciona primeiro um curso…');
    resetSelect(subjectSelect, 'opt-disciplina', 'Seleciona primeiro o ano…');
    schoolSelect.disabled = true;
    if (submitButton) submitButton.disabled = true;
    setStructureStatus(
        translate('upload-structure-loading', 'A carregar escolas, cursos e disciplinas…'),
    );

    let structure;
    try {
        if (typeof notesService === 'undefined' || typeof notesService.getStructure !== 'function') {
            throw new Error('O serviço da estrutura académica não está disponível.');
        }

        structure = await notesService.getStructure();
    } catch (error) {
        console.error('Não foi possível carregar a estrutura académica:', error);
        setStructureStatus(
            translate('upload-structure-error', 'Não foi possível carregar escolas, cursos e disciplinas. Atualiza a página e tenta novamente.'),
            'error',
        );
        return;
    }

    const schools = isRecord(structure)
        ? Object.entries(structure).filter(([, courses]) => isRecord(courses))
        : [];

    if (!schools.length) {
        console.error('A API devolveu uma estrutura académica vazia ou inválida.');
        setStructureStatus(
            translate('upload-structure-error', 'Não foi possível carregar escolas, cursos e disciplinas. Atualiza a página e tenta novamente.'),
            'error',
        );
        return;
    }

    appendOptions(schoolSelect, schools.map(([school]) => school));
    schoolSelect.disabled = false;
    if (submitButton) submitButton.disabled = false;
    setStructureStatus('');

    const params = new URLSearchParams(window.location.search);
    const requestedSchool = form.id === 'form-upload' ? params.get('escola') || '' : '';
    const requestedCourse = form.id === 'form-upload' ? params.get('curso') || '' : '';
    const requestedYear = form.id === 'form-upload' ? params.get('ano') || '' : '';
    const requestedSubject = form.id === 'form-upload' ? params.get('disciplina') || '' : '';

    function updateSubjects(preferredSubject = '') {
        const courses = structure[schoolSelect.value];
        const years = isRecord(courses) ? courses[courseSelect.value] : null;
        const subjects = isRecord(years) ? years[yearSelect.value] : null;

        resetSelect(subjectSelect, 'opt-disciplina', 'Seleciona primeiro o ano…');
        if (!Array.isArray(subjects)) return;

        appendOptions(subjectSelect, subjects);
        subjectSelect.disabled = false;
        if (subjects.includes(preferredSubject)) subjectSelect.value = preferredSubject;
    }

    function updateYears(preferredYear = '', preferredSubject = '') {
        const courses = structure[schoolSelect.value];
        const years = isRecord(courses) ? courses[courseSelect.value] : null;

        resetSelect(yearSelect, 'opt-ano', 'Seleciona primeiro um curso…');
        resetSelect(subjectSelect, 'opt-disciplina', 'Seleciona primeiro o ano…');
        if (!isRecord(years)) return;

        const availableYears = Object.keys(years);
        appendOptions(yearSelect, availableYears);
        yearSelect.disabled = false;
        if (availableYears.includes(preferredYear)) yearSelect.value = preferredYear;
        updateSubjects(preferredSubject);
    }

    function updateCourses(preferredCourse = '', preferredYear = '', preferredSubject = '') {
        const courses = structure[schoolSelect.value];

        resetSelect(courseSelect, 'opt-curso', 'Seleciona primeiro uma escola…');
        resetSelect(yearSelect, 'opt-ano', 'Seleciona primeiro um curso…');
        resetSelect(subjectSelect, 'opt-disciplina', 'Seleciona primeiro o ano…');
        if (!isRecord(courses)) return;

        const availableCourses = Object.keys(courses);
        appendOptions(courseSelect, availableCourses);
        courseSelect.disabled = false;
        if (availableCourses.includes(preferredCourse)) courseSelect.value = preferredCourse;
        updateYears(preferredYear, preferredSubject);
    }

    schoolSelect.addEventListener('change', () => updateCourses());
    courseSelect.addEventListener('change', () => updateYears());
    yearSelect.addEventListener('change', () => updateSubjects());

    if (schools.some(([school]) => school === requestedSchool)) {
        schoolSelect.value = requestedSchool;
        updateCourses(requestedCourse, requestedYear, requestedSubject);
    }
}
