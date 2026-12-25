
import azure.functions as func
import json
import os
import uuid
from datetime import datetime, timezone
from azure.storage.blob import BlobServiceClient

app = func.FunctionApp(http_auth_level=func.AuthLevel.FUNCTION)


def get_storage_client():
    connection_string = os.environ.get("PAYPROOF_STORAGE_CONNECTION_STRING")
    if not connection_string:
        raise ValueError("Storage connection string is not configured.")
    return BlobServiceClient.from_connection_string(connection_string)


@app.route(route="receive-payment", methods=["POST"])
def receive_payment(req: func.HttpRequest) -> func.HttpResponse:
    try:
        data = req.get_json()

        required_fields = ["transaction_id", "amount"]
        if not all(data.get(field) for field in required_fields):
            return func.HttpResponse(
                "transaction_id and amount are required.",
                status_code=400
            )

        receipt_id = str(uuid.uuid4())
        receipt = {
            "receipt_id": receipt_id,
            "transaction_id": data["transaction_id"],
            "amount": data["amount"],
            "sender_name": data.get("sender_name", ""),
            "status": "pending",
            "received_at": datetime.now(timezone.utc).isoformat()
        }

        client = get_storage_client()
        blob = client.get_blob_client(
            container="payment-receipts",
            blob=f"{receipt_id}.json"
        )
        blob.upload_blob(json.dumps(receipt), overwrite=False)

        return func.HttpResponse(
            json.dumps({
                "message": "Payment receipt received.",
                "receipt_id": receipt_id,
                "status": "pending"
            }),
            status_code=201,
            mimetype="application/json"
        )

    except ValueError as e:
        return func.HttpResponse(str(e), status_code=400)
    except Exception:
        return func.HttpResponse(
            "Unable to receive payment receipt.",
            status_code=500
        )


@app.route(route="process-payment", methods=["POST"])
def process_payment(req: func.HttpRequest) -> func.HttpResponse:
    try:
        data = req.get_json()
        receipt_id = data.get("receipt_id")
        decision = data.get("decision")

        if not receipt_id or decision not in ["approved", "rejected"]:
            return func.HttpResponse(
                "Provide receipt_id and decision (approved/rejected).",
                status_code=400
            )

        client = get_storage_client()

        source_blob = client.get_blob_client(
            container="payment-receipts",
            blob=f"{receipt_id}.json"
        )

        receipt = json.loads(source_blob.download_blob().readall())

        receipt["status"] = decision
        receipt["processed_at"] = datetime.now(timezone.utc).isoformat()

        destination_blob = client.get_blob_client(
            container="processed-payments",
            blob=f"{receipt_id}.json"
        )
        destination_blob.upload_blob(json.dumps(receipt), overwrite=True)

        return func.HttpResponse(
            json.dumps({
                "message": "Receipt processed.",
                "receipt_id": receipt_id,
                "status": decision
            }),
            status_code=200,
            mimetype="application/json"
        )

    except Exception:
        return func.HttpResponse(
            "Unable to process payment receipt.",
            status_code=500
        )

@app.route(route="payment-history", methods=["GET"])
def payment_history(req: func.HttpRequest) -> func.HttpResponse:
    try:
        client = get_storage_client()

        payments = []

        # Fetch pending receipts
        pending_container = client.get_container_client("payment-receipts")

        for blob in pending_container.list_blobs():
            blob_client = pending_container.get_blob_client(blob.name)
            receipt = json.loads(blob_client.download_blob().readall())
            payments.append(receipt)

        # Fetch processed receipts
        processed_container = client.get_container_client("processed-payments")

        for blob in processed_container.list_blobs():
            blob_client = processed_container.get_blob_client(blob.name)
            receipt = json.loads(blob_client.download_blob().readall())
            payments.append(receipt)

        return func.HttpResponse(
            json.dumps(payments),
            status_code=200,
            mimetype="application/json"
        )

    except Exception:
        return func.HttpResponse(
            "Unable to fetch payment history.",
            status_code=500
        )
