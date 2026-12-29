import React from 'react';
import './PainScaleQuestion.css';
import Question from '../generalComponents/Question';
import { useLanguage } from '../LanguageContext';


// Import all face images
import face0 from '../../images/pain-faces/0.png';
import face1 from '../../images/pain-faces/1.png';
import face2 from '../../images/pain-faces/2.png';
import face3 from '../../images/pain-faces/3.png';
import face4 from '../../images/pain-faces/4.png';
import face5 from '../../images/pain-faces/5.png';
import face6 from '../../images/pain-faces/6.png';
import face7 from '../../images/pain-faces/7.png';
import face8 from '../../images/pain-faces/8.png';
import face9 from '../../images/pain-faces/9.png';
import face10 from '../../images/pain-faces/10.png';

const PainScaleQuestion = ({
    id,
    text,
    selectedValue,
    onSelect,
    min = 0,
    max = 10
}) => {
    // Generate array of options
    const options = Array.from({ length: max - min + 1 }, (_, i) => i + min);

    // Words under the faces (0–10), in the language of the page
    const { language } = useLanguage();
    const faceLabelsEn = [
        'Pain Free',
        'Very Mild',
        'Discomforting',
        'Tolerable',
        'Distressing',
        'Very Distressing',
        'Intense',
        'Very Intense',
        'Utterly Horrible',
        'Excruciating Unbearable',
        'Unimaginable Unspeakable'
    ];
    const faceLabelsHe = [
        'ללא כאב',
        'קל מאוד',
        'לא נוח',
        'נסבל',
        'מציק',
        'מציק מאוד',
        'חזק',
        'חזק מאוד',
        'נורא ביותר',
        'מייסר, בלתי נסבל',
        'מעבר לכל דמיון, בלתי ניתן לתיאור'
    ];
    const faceLabels = language === 'he' ? faceLabelsHe : faceLabelsEn;

    // Array of imported face images
    const faceImages = [
        face0, face1, face2, face3, face4, face5,
        face6, face7, face8, face9, face10
    ];

    return (
        <div className="pain-scale-question">
            <p className="question-text-pain">{text}</p>

            {/* Faces are clickable too. On mobile they become the answer buttons
                (two rows of large cards) and the separate number row is hidden. */}
            <div className="pain-scale-faces" dir="ltr" role="radiogroup" aria-label={text}>
                {options.map((value) => {
                    const selected = selectedValue === value;
                    return (
                        <button
                            type="button"
                            key={`face-${value}`}
                            role="radio"
                            aria-checked={selected}
                            className={`pain-face-container ${selected ? 'selected' : ''}`}
                            onClick={() => onSelect(id, value)}
                        >
                            <img
                                src={faceImages[value]}
                                alt=""
                                className="pain-face"
                            />
                            <span className="pain-label" dir={language === 'he' ? 'rtl' : 'ltr'}>{faceLabels[value]}</span>
                            <span className="pain-value">{value}</span>
                        </button>
                    );
                })}
                <div className="pain-scale-line"></div>
            </div>

            <div className="pain-number-row">
                <Question
                    id={id}
                    selectedValue={selectedValue}
                    onSelect={onSelect}
                    options={options}
                />
            </div>
        </div>
    );
};

export default PainScaleQuestion;