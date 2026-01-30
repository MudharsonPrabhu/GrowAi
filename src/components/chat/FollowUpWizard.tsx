import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { FollowUpAnswers } from "@/types/scan-chat";
import { ChevronRight, SkipForward, HelpCircle } from "lucide-react";

interface FollowUpWizardProps {
    onComplete: (answers: FollowUpAnswers) => void;
    onSkip: () => void;
}

type QuestionKey = keyof FollowUpAnswers;

interface Question {
    key: QuestionKey;
    title: string;
    description: string;
    options: { value: string; label: string; emoji: string }[];
}

const questions: Question[] = [
    {
        key: "plantsAffected",
        title: "How many plants are affected?",
        description: "This helps us understand the outbreak scale",
        options: [
            { value: "1-10", label: "1-10 plants", emoji: "🌱" },
            { value: "10-50", label: "10-50 plants", emoji: "🌿" },
            { value: ">50", label: "More than 50", emoji: "🌾" },
            { value: "not_sure", label: "Not sure", emoji: "❓" },
        ],
    },
    {
        key: "spreadingFast",
        title: "Is the disease spreading quickly?",
        description: "Has it spread to new plants recently?",
        options: [
            { value: "yes", label: "Yes, spreading fast", emoji: "⚡" },
            { value: "no", label: "No, stable", emoji: "✋" },
            { value: "not_sure", label: "Not sure", emoji: "❓" },
        ],
    },
    {
        key: "growthStage",
        title: "What is the growth stage?",
        description: "Current stage of the affected plants",
        options: [
            { value: "seedling", label: "Seedling", emoji: "🌱" },
            { value: "vegetative", label: "Vegetative", emoji: "🌿" },
            { value: "flowering", label: "Flowering", emoji: "🌸" },
            { value: "fruiting", label: "Fruiting/Grain filling", emoji: "🍎" },
            { value: "maturity", label: "Maturity/Harvest", emoji: "🌾" },
            { value: "not_sure", label: "Not sure", emoji: "❓" },
        ],
    },
];

export function FollowUpWizard({ onComplete, onSkip }: FollowUpWizardProps) {
    const [currentStep, setCurrentStep] = useState(0);
    const [answers, setAnswers] = useState<Partial<FollowUpAnswers>>({});

    const currentQuestion = questions[currentStep];
    const isLastStep = currentStep === questions.length - 1;
    const currentAnswer = answers[currentQuestion.key];

    const handleAnswer = (value: string) => {
        setAnswers((prev) => ({
            ...prev,
            [currentQuestion.key]: value,
        }));
    };

    const handleNext = () => {
        if (isLastStep) {
            // All questions answered, complete the wizard
            onComplete(answers as FollowUpAnswers);
        } else {
            setCurrentStep((prev) => prev + 1);
        }
    };

    const canProceed = currentAnswer !== undefined;

    return (
        <Card className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 border-blue-200 p-4 mb-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-blue-600" />
                    <h4 className="font-semibold text-blue-800">
                        Quick Questions ({currentStep + 1}/{questions.length})
                    </h4>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onSkip}
                    className="text-muted-foreground hover:text-foreground"
                >
                    <SkipForward className="w-4 h-4 mr-1" />
                    Skip
                </Button>
            </div>

            {/* Progress bar */}
            <div className="w-full h-1.5 bg-blue-100 rounded-full mb-4 overflow-hidden">
                <div
                    className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300"
                    style={{ width: `${((currentStep + 1) / questions.length) * 100}%` }}
                />
            </div>

            <div className="mb-4">
                <h5 className="font-medium text-gray-800 mb-1">
                    {currentQuestion.title}
                </h5>
                <p className="text-sm text-muted-foreground">
                    {currentQuestion.description}
                </p>
            </div>

            <RadioGroup
                value={currentAnswer}
                onValueChange={handleAnswer}
                className="grid gap-2"
            >
                {currentQuestion.options.map((option) => (
                    <Label
                        key={option.value}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${currentAnswer === option.value
                                ? "bg-blue-100 border-blue-400 shadow-sm"
                                : "bg-white border-gray-200 hover:bg-gray-50"
                            }`}
                    >
                        <RadioGroupItem value={option.value} />
                        <span className="text-lg">{option.emoji}</span>
                        <span className="text-sm font-medium">{option.label}</span>
                    </Label>
                ))}
            </RadioGroup>

            <div className="flex justify-end mt-4">
                <Button
                    onClick={handleNext}
                    disabled={!canProceed}
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600"
                >
                    {isLastStep ? "Continue to Chat" : "Next"}
                    <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
            </div>

            <p className="text-xs text-center text-muted-foreground mt-3">
                💡 These answers help the AI give more accurate advice
            </p>
        </Card>
    );
}
