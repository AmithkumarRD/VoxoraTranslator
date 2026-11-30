
import requests
import json
import time

# LinguaAI FastAPI endpoint
URL = "http://localhost:8000/translate"

# English to Kannada test
payload = {
    "source_language": "en",
    "target_language": "kn",
    "input_text": "Hello, how are you?"
}

print("=" * 50)
print("       LINGUAAI LIVE TRANSLATION TEST")
print("=" * 50)

try:
    print("\nConnecting to LinguaAI backend...")

    start_time = time.time()

    response = requests.post(
        URL,
        json=payload,
        headers={"Content-Type": "application/json"},
        timeout=180
    )

    end_time = time.time()

    print("\nHTTP STATUS:", response.status_code)
    print("TOTAL RESPONSE TIME:", round(end_time - start_time, 2), "seconds")

    print("\nFULL API RESPONSE:")
    try:
        result = response.json()
        print(json.dumps(result, indent=4, ensure_ascii=False))

        print("\nTRANSLATION RESULT:")

        translation = (
            result.get("translated_text")
            or result.get("translation")
            or result.get("output_text")
        )

        print(translation if translation else "Translation field not identified. Check full response.")

        print("\nMODEL USED:")
        print(
            result.get("model_used")
            or result.get("model")
            or "Not specified by API"
        )

    except ValueError:
        print(response.text)

except requests.exceptions.ConnectionError:
    print("\nERROR: Backend is not running.")
    print("Start FastAPI using:")
    print("python -m uvicorn backend.main:app --reload")

except requests.exceptions.Timeout:
    print("\nERROR: Request timed out.")

except Exception as error:
    print("\nERROR:", error)

print("\n" + "=" * 50)
print("             TEST COMPLETED")
print("=" * 50)
