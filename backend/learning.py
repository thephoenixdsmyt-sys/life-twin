from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from pathlib import Path
import csv

router = APIRouter(prefix="/api")
BANK = {
    "Java": [
        ("Which type stores a whole number such as 42?", ["boolean", "int", "String"], 1, "An int stores whole numbers within a defined range."),
        ("What does System.out.println print to?", ["The standard output", "A database", "A source file"], 0, "System.out is the standard output stream."),
        ("Which statement reaches the alternate branch of an if?", ["continue", "return", "else"], 2, "The else branch runs when the if condition is false.")
    ],
    "Python": [
        ("Which built-in function displays a message?", ["input", "print", "len"], 1, "print writes its arguments to standard output by default."),
        ("What does len(['a', 'b']) return?", ["1", "2", "'ab'"], 1, "len returns the number of elements."),
        ("How does Python group statements inside an if block?", ["Indentation", "Curly braces", "Parentheses"], 0, "Statements in the same block share an indentation level.")
    ],
    "Programming": [
        ("Which data structure removes the most recently added item first?", ["Queue","Stack","Set"], 1, "A stack follows last in, first out."),
        ("What does a relational primary key identify?", ["A unique row","The first column","The newest transaction"], 0, "A primary key uniquely identifies each row."),
        ("What is the worst-case lookup cost of binary search on a sorted array?", ["O(n)","O(log n)","O(1)"], 1, "Each comparison eliminates approximately half the remaining array.")
    ],
    "Aptitude": [
        ("A task takes 90 minutes. How many hours is that?", ["0.9","1.5","1.9"], 1, "Divide 90 by 60 minutes per hour."),
        ("A score increases from 40 to 50. What is the relative increase?", ["10%","20%","25%"], 2, "The increase of 10 divided by the initial 40 equals 25%."),
        ("What is the median of 2, 5, 8 and 11?", ["5","6.5","8"], 1, "Average the middle two values, 5 and 8.")
    ]
}
ALTERNATE_BANK = {
    "Java": [
        ("What does System.out.println(7 / 2) print?", ["3.5", "3", "4"], 1,
         "Dividing two ints discards the fractional part."),
        ("What does this loop print? for (int i = 0; i < 3; i++) System.out.print(i);",
         ["012", "123", "0123"], 0, "The loop starts at zero and stops before i reaches three."),
        ("How many elements are in new int[]{3, 5, 8}?", ["2", "3", "8"], 1,
         "The array contains three values.")
    ],
    "Python": [
        ("What does print(7 // 2) display?", ["3.5", "3", "4"], 1,
         "Floor division returns the integer quotient rounded down."),
        ("What values does for n in range(3) visit?", ["0, 1, 2", "1, 2, 3", "0, 1, 2, 3"], 0,
         "range starts at zero by default and excludes the stop value."),
        ("What does nums[-1] return when nums = [3, 5, 8]?", ["3", "5", "8"], 2,
         "Index -1 accesses the last element.")
    ],
    "Programming": [
        ("Which data structure would you use to serve requests in arrival order?",
         ["Stack", "Queue", "Set"], 1, "A queue processes the earliest item first."),
        ("Which SQL clause restricts rows to age 18 and above?",
         ["ORDER BY age", "WHERE age >= 18", "GROUP BY age"], 1, "WHERE applies a filter to rows."),
        ("What should you usually do before using binary search on an unordered list?",
         ["Sort it", "Reverse it", "Delete duplicates"], 0, "Binary search assumes an ordered sequence.")
    ],
    "Aptitude": [
        ("How many hours are 150 minutes?", ["1.5", "2.5", "3"], 1, "Divide 150 by 60."),
        ("An 80-point score falls to 60. What is the relative decrease?",
         ["20%", "25%", "33%"], 1, "The decrease is 20 divided by the original 80."),
        ("What is the median of 3, 8, 9, 12 and 14?", ["8", "9", "10"], 1, "The middle value is 9.")
    ],
}

EXTRA = {
    "Python": [
        ("Which literal creates an empty dictionary?", ["[]", "{}", "()"], 1, "Braces with no elements create a dictionary."),
        ("Which keyword defines a function?", ["def", "func", "method"], 0, "A function definition starts with def."),
        ("What does 'cat'.upper() return?", ["Cat", "cat", "CAT"], 2, "upper converts every lowercase letter to uppercase."),
        ("Which method adds a single item to the end of a list?", ["push", "append", "add"], 1, "append adds its argument as one new element.")
    ],
    "Java": [
        ("Which keyword creates a subclass of a class?", ["extends", "implements", "inherits"], 0, "extends declares a superclass."),
        ("How do you compare the contents of two non-null strings a and b?", ["a == b", "a.equals(b)", "a = b"], 1, "String.equals compares character sequences."),
        ("Which access modifier restricts a member to its enclosing top-level class and nested types?", ["public", "protected", "private"], 2, "private prevents access from unrelated classes."),
        ("Which block handles a thrown exception?", ["try", "catch", "finally"], 1, "A matching catch block handles the exception.")
    ],
    "Programming": [
        ("Which operator commonly gives the remainder of integer division?", ["%", "/", "*"], 0, "Modulo gives the remainder for positive integers."),
        ("What stops a recursive function from calling itself indefinitely?", ["A global variable", "A base case", "A comment"], 1, "The base case returns without recurring."),
        ("Which tool records changes to source files over time?", ["Compiler", "Debugger", "Git"], 2, "Git tracks file revisions in commits."),
        ("How many bits are in one modern byte?", ["8 bits", "16 bits", "32 bits"], 0, "A byte consists of eight bits.")
    ],
    "Aptitude": [
        ("What is the next term when each number doubles: 3, 6, 12, 24?", ["36", "42", "48"], 2, "Twice 24 is 48."),
        ("A cyclist travels 36 km in 3 hours. What is the average speed?", ["12 km/h", "18 km/h", "9 km/h"], 0, "Divide distance by time."),
        ("If 20 coins are split in the ratio 2:3, how many are in the smaller share?", ["6 coins", "8 coins", "10 coins"], 1, "Two of five equal parts give 2 times 4 coins."),
        ("What is the probability of rolling an even number on a fair six-sided die numbered 1 to 6?", ["1/3", "1/6", "1/2"], 2, "Three of the six outcomes are even.")
    ]
}

def question_set(topic: str, variant: int, count: int = 3):
    if topic not in BANK:
        raise HTTPException(404, "Unknown topic")
    if not 0 <= variant <= 100000:
        raise HTTPException(422, "Unknown question set")
    if count not in (3, 5, 10):
        raise HTTPException(422, "Choose 3, 5 or 10 questions")
    if variant and not (variant==1 and count<=5):
        from backend.practice_sets import applied
        return applied(topic, variant)[:count]
    first, second = (BANK, ALTERNATE_BANK) if not variant else (ALTERNATE_BANK, BANK)
    extra = EXTRA[topic]
    return (first[topic] + (extra[::-1] if variant else extra) + second[topic])[:count]

@router.get("/quizzes/{topic}")
def quiz(topic: str, variant: int = 0, count: int = 3):
    return [dict(question=q, options=opts) for q, opts, _, _ in question_set(topic, variant, count)]

class Answers(BaseModel):
    choices:list[int]
    count: int = 3
    variant: int = 0

@router.post("/quizzes/{topic}/grade")
def grade(topic: str, answers: Answers):
    questions = question_set(topic, answers.variant, answers.count)
    if len(answers.choices) != len(questions) or any(
        i not in range(len(options)) for i, (_, options, _, _) in zip(answers.choices, questions)
    ):
        raise HTTPException(422, "Select one option for each question")
    results = [
        dict(correct=i == answer, answer=opts[answer], explanation=why)
        for i, (_, opts, answer, why) in zip(answers.choices, questions)
    ]
    return dict(score=sum(r["correct"] for r in results), total=len(results), results=results)
@router.get("/career-targets")
def career_targets():
    path=Path(__file__).resolve().parents[1]/"dataset/Life_Twin_AI_Complete_CSV/career_skill_targets.csv"
    with path.open(newline="") as f:
        targets = list(csv.DictReader(f))
    references = {
        "Full Stack Developer": {"Programming": 75, "Web development": 75, "SQL": 65},
        "Backend Developer": {"Programming": 78, "API design": 75, "SQL": 75},
        "Data Analyst": {"SQL": 75, "Statistics": 70, "Data visualization": 75},
        "AI/ML Engineer": {"Programming": 80, "Statistics": 78, "Machine learning": 80},
        "Software Tester": {"Test design": 80, "Test automation": 70, "Communication": 65},
        "Cybersecurity Analyst": {"Networking": 77, "Security fundamentals": 80, "Incident analysis": 75},
    }
    return [
        {"role": role, "skill": skill, "target_score_0_100": str(score), "source": "curated reference"}
        for role, skills in references.items() for skill, score in skills.items()
    ] + targets
