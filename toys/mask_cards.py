# Hide card numbers in a reply before a customer sees it.
# Run it with: python mask_cards.py   (nothing to install)
import re


def luhn_ok(digits):
    """The check-digit rule real card numbers pass."""
    total = 0
    for position, char in enumerate(reversed(digits)):
        digit = int(char)
        if position % 2 == 1:  # every second digit from the right is doubled
            digit = digit * 2
            if digit > 9:
                digit = digit - 9
        total = total + digit
    return total % 10 == 0


def mask(text):
    for number in re.findall(r"\d[\d ]{11,21}\d", text):  # 13 or more digits, maybe with spaces
        digits = number.replace(" ", "")
        if luhn_ok(digits):
            text = text.replace(number, "•••• " + digits[-4:])
    return text


print(luhn_ok("4111111111111111"), luhn_ok("1234567812345678"))
print(mask("Your card is 4111 1111 1111 1111."))
print(mask("Your order number is 1234567812345678."))
