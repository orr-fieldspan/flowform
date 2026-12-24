# Takes an order number, asks the carrier, returns the status text as it is.
# No model in here.
import sys
from carrier import lookup   # our wrapper around the carrier's tracking page

def parcel_status(order_no: str) -> str:
    row = lookup(order_no)
    return row.status if row else "unknown order number"

if __name__ == "__main__":
    print(parcel_status(sys.argv[1]))
