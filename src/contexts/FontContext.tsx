'use client'
import React, { createContext, useContext, useState, useEffect } from 'react';

interface FontContextType {
    fontDyslexic: boolean;
    setFontDyslexic: (value: boolean) => void;
}

const FontContext = createContext<FontContextType | undefined>(undefined);

export function FontProvider({ children }: { children: React.ReactNode }) {
    const [fontDyslexic, setFontDyslexic] = useState(false);

    useEffect(() => {
        // Load from localStorage
        const saved = localStorage.getItem('fontDyslexic');
        if (saved !== null) {
            setFontDyslexic(JSON.parse(saved));
        }
    }, []);

    useEffect(() => {
        // Save to localStorage and apply to document
        localStorage.setItem('fontDyslexic', JSON.stringify(fontDyslexic));
        if (fontDyslexic) {
            document.documentElement.classList.add('font-dyslexic');
        } else {
            document.documentElement.classList.remove('font-dyslexic');
        }
    }, [fontDyslexic]);

    return (
        <FontContext.Provider value={{ fontDyslexic, setFontDyslexic }}>
            {children}
        </FontContext.Provider>
    );
}

export function useFontSettings() {
    const context = useContext(FontContext);
    if (context === undefined) {
        throw new Error('useFontSettings must be used within a FontProvider');
    }
    return context;
}