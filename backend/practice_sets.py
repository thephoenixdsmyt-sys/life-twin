"""Reproducible applied exercises. The attempt number selects new inputs."""
import random

def applied(topic: str, attempt: int):
    rng = random.Random(f"{topic}:{attempt}")
    rows = []
    def ask(prompt, answer, why):
        options = [answer, answer + 1, answer + rng.randint(2, 6)]
        options[rng.choice([1,2])] = answer - 1
        rng.shuffle(options)
        rows.append((prompt, list(map(str, options)), options.index(answer), why))
    a = attempt + 6
    b = 2 + attempt % 4
    n = a*b
    if topic in ("Java","Python"):
        java = topic == "Java"
        div = "/" if java else "//"
        ask(f"What is the value of {n+1} {div} {b}?", a, "Integer division drops the positive fractional remainder.")
        ask(f"Evaluate {a} + {b} * {a}.", a+n, "Multiply before adding.")
        ask(f"What is {n+1} % {a}?", 1, f"{n} is a multiple of {a}.")
        ask(f"A zero-based array has {n} elements. What is the last index?", n-1, "Indices start at 0.")
        ask(f"A loop starts at {b}, adds 1 each time and stops before {a}. How many iterations?", a-b, "Subtract the start from the exclusive stop.")
        ask(f"An outer loop runs {a} times. Its inner loop runs {b} times per pass. Total inner passes?", n, "Multiply the iteration counts.")
        ask(f"What is the length of the string 'item{a}'?", len(f"item{a}"), "Count letters and digits.")
        ask(f"Set x = {a}, then x += {b}. What is x?", a+b, "The compound assignment adds to x.")
        ask(f"If f(x) returns x - {b}, what is f(f({n}))?", n-2*b, "Apply the subtraction twice.")
        ask(f"How many multiples of {b} lie between 1 and {n} inclusive?", a, "Divide the upper bound by the step.")
    elif topic=="Programming":
        ask(f"Push {a} integers onto an empty stack and pop {b}. How many remain?", a-b, "Each pop removes one value.")
        ask(f"Enqueue the numbers {a} through {n} in order. What leaves first?", a, "A queue serves the earliest arrival.")
        ask(f"How many bits are in {a} bytes?", a*8, "Each byte has eight bits.")
        ask(f"How many cells does a {b} by {a} matrix contain?", n, "Multiply rows by columns.")
        ask(f"A tree has {a} vertices. How many edges?", a-1, "Every non-root vertex has one parent.")
        ask(f"How many values are possible with {b+2} bits, including zero, in each of {a} independent registers considered individually?", 2**(b+2), "Each bit doubles the possibilities per register.")
        ask(f"An array contains {n} entries. What is its final zero-based index?", n-1, "Subtract one from the length.")
        ask(f"How many comparisons does a linear search make for a missing item in {a} entries?", a, "Every element must be checked.")
        ask(f"A cross join pairs {a} records with {b+1} records. How many rows result?", a*(b+1), "Every pair is returned.")
        ask(f"A cache has {n} hits and {b} misses. Total requests?", n+b, "Each request is either a hit or a miss.")
    else:
        ask(f"What is 10% of {10*a}?", a, "Divide by ten.")
        ask(f"What is the average of {a-2}, {a}, and {a+2}?", a, "The offsets cancel.")
        ask(f"Split {n} tickets equally among {b} people. Tickets each?", a, "Divide the total by the number of people.")
        ask(f"Travel at {a} km/h for {b} hours. Distance in km?", n, "Multiply speed by time.")
        ask(f"Convert {a} hours to minutes.", a*60, "Each hour contains 60 minutes.")
        ask(f"Find the perimeter of a rectangle with sides {a} and {b}.", 2*(a+b), "Add all four sides.")
        ask(f"Continue the constant step sequence {a}, {a+b}, {a+2*b}.", a+3*b, "Add the same difference again.")
        ask(f"After a 25% discount on {4*a}, how much do you pay?", 3*a, "Pay three quarters of the original.")
        ask(f"Solve x + {b} = {n}.", n-b, "Subtract the same number from both sides.")
        ask(f"How many days are in {a} complete weeks?", 7*a, "Each week has seven days.")
    rng.shuffle(rows)
    return rows
