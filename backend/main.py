import base64
import json
import uuid
import random
import httpx
import websocket # pyright: ignore[reportMissingImports]
import logging  # <-- add this
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# --- Logging Setup ---
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("backend")  # <-- add this

# --- Configuration ---
# Update these URLs if your services are on different machines
LM_STUDIO_URL = "http://localhost:1234/v1/completions"
COMFYUI_URL = "http://127.0.0.1:8188"
COMFYUI_WS_URL = "ws://127.0.0.1:8188/ws"

# These are the specific node IDs from your "SD2.5M_Marketing_Banner.json"
# Update these to match your SD2.5M workflow
POSITIVE_PROMPT_NODE_ID = "6"
NEGATIVE_PROMPT_NODE_ID = "71"
SEED_NODE_ID = "294"  # SD2.5M uses seed in KSampler node
RESOLUTION_NODE_ID = "135"
WORKFLOW_FILE = "SD3.5M_Marketing_Banner.json" # Your workflow file name

app = FastAPI()

# --- CORS Middleware ---
# Allows your frontend (e.g., running on port 3000 or 5173) to communicate with this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173","http://localhost:1234","http://127.0.0.1:8188"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Models for Request Body ---
class ContentRequest(BaseModel):
    description: str
    platform: str = "Instagram"

# --- ComfyUI Helper Functions ---

def queue_prompt(prompt_workflow, client_id):
    """Sends the prompt workflow to ComfyUI to be queued."""
    import requests
    try:
        p = {"prompt": prompt_workflow, "client_id": client_id}
        data = json.dumps(p).encode('utf-8')
        response = requests.post(f"{COMFYUI_URL}/prompt", data=data)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"ComfyUI service unavailable: {e}")

def fetch_images_from_history(prompt_id):
    """Fetches the output images from ComfyUI's history."""
    import requests
    try:
        history_response = requests.get(f"{COMFYUI_URL}/history/{prompt_id}")
        history_response.raise_for_status()
        history = history_response.json()

        if prompt_id not in history:
            raise HTTPException(status_code=404, detail="Prompt ID not found in ComfyUI history.")

        outputs = history[prompt_id]['outputs']
        images_data = []
        for node_id in outputs:
            if 'images' in outputs[node_id]:
                for image_info in outputs[node_id]['images']:
                    image_url = f"{COMFYUI_URL}/view?filename={image_info['filename']}&subfolder={image_info['subfolder']}&type={image_info['type']}"
                    image_response = requests.get(image_url)
                    if image_response.status_code == 200:
                        images_data.append(image_response.content)
        return images_data
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch image from ComfyUI history: {e}")

def get_images_from_ws(ws, prompt_workflow, client_id):
    """Queues a prompt and waits on the WebSocket for the final output images."""
    try:
        prompt_id = queue_prompt(prompt_workflow, client_id)['prompt_id']
        
        while True:
            out = ws.recv()
            if isinstance(out, str):
                message = json.loads(out)
                if message['type'] == 'executed' and message['data']['prompt_id'] == prompt_id:
                    return fetch_images_from_history(prompt_id)
    except websocket.WebSocketConnectionClosedException:  # pyright: ignore[reportAttributeAccessIssue]
        logger.error("ComfyUI connection closed unexpectedly.")  # <-- replace print
        raise HTTPException(status_code=500, detail="ComfyUI connection closed unexpectedly.")
    except Exception as e:
        logger.error(f"An error occurred during WebSocket communication: {e}")  # <-- replace print
        raise HTTPException(status_code=500, detail="Failed to get image from ComfyUI.")

# --- API Endpoint ---

@app.post("/generate")
async def start_generation(request: ContentRequest):
    """
    Starts the generation process and immediately returns a prompt_id for polling.
    """
    try:
        # 1. Generate caption
        llm_prompt = f"Create a catchy, engaging {request.platform} post caption for: {request.description}."
        async with httpx.AsyncClient() as client:
            llm_response = await client.post(LM_STUDIO_URL, json={
                "model": "openai/gpt-oss-20b", # Replace with your loaded model name
                "prompt": llm_prompt,
                "max_tokens": 100
            }, timeout=30.0)
            llm_response.raise_for_status()
            raw_text = llm_response.json()['choices'][0]['text']
            caption = raw_text.split('<|message|>')[-1].strip()

        # 2. Load and modify workflow
        with open(WORKFLOW_FILE, "r", encoding="utf-8") as f:
            workflow_data = json.load(f)

        if 'nodes' in workflow_data:
            nodes = workflow_data['nodes']
            prompt_workflow = {str(node['id']): node for node in nodes}
        else:
            prompt_workflow = workflow_data

        image_prompt = f"A modern social media graphic for {request.description}, trending on artstation, sharp focus."
        negative_prompt = "blurry, low quality, text, watermark, ugly, deformed"
        
        prompt_workflow[POSITIVE_PROMPT_NODE_ID]["inputs"]["text"] = image_prompt
        prompt_workflow[NEGATIVE_PROMPT_NODE_ID]["inputs"]["text"] = negative_prompt
        
        # Fix: Set seed in 'inputs' for SD3.5M
        if SEED_NODE_ID in prompt_workflow:
            if "inputs" in prompt_workflow[SEED_NODE_ID]:
                prompt_workflow[SEED_NODE_ID]["inputs"]["seed"] = random.randint(0, 999999999999)
            # Remove widgets_values assignment for SD3.5M

        # 3. Queue the prompt in ComfyUI
        client_id = str(uuid.uuid4())
        queued_prompt = queue_prompt(prompt_workflow, client_id)
        prompt_id = queued_prompt.get('prompt_id')

        if not prompt_id:
            raise HTTPException(status_code=500, detail="Failed to queue prompt in ComfyUI.")

        # 4. Immediately return the ID and caption
        return {"caption": caption, "prompt_id": prompt_id}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An error occurred: {e}")


@app.get("/status/{prompt_id}")
async def get_status(prompt_id: str):
    """
    Checks the status of a generation job using its prompt_id.
    """
    try:
        images_data = fetch_images_from_history(prompt_id)
        if images_data:
            image_base64 = base64.b64encode(images_data[0]).decode('utf-8')
            return {"status": "completed", "image": image_base64}
        else:
            return {"status": "processing"}
    except HTTPException as e:
        if e.status_code == 404:
            # Prompt not found yet, still processing
            return {"status": "processing"}
        raise