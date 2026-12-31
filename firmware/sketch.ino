#include <WiFi.h>
#include <PubSubClient.h>

const int TEMP_PIN = 34;
const int VOLTAGE_PIN = 35;

const unsigned long interval = 1000;
unsigned long lastTransmission = 0;
unsigned long lastMqttAttempt = 0;

WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

const char* broker = "broker.hivemq.com";
const char* topic = "aegis/demo/a7f2c9e1/telemetry";

enum SystemState {
  NORMAL,
  WARNING,
  SAFE_MODE
};

SystemState currentState = NORMAL;
bool resetRequested = false;

const char* getStateName() {
  switch (currentState) {
    case NORMAL:
      return "NORMAL";
    case WARNING:
      return "WARNING";
    case SAFE_MODE:
      return "SAFE_MODE";
  }

  return "UNKNOWN";
}

void updateState(float temperature, float voltage) {

  bool critical =
    temperature >= 85 ||
    voltage < 2.8 ||
    voltage > 3.6;

  bool warning = temperature >= 70;

  if (critical) {
    currentState = SAFE_MODE;
  }
  else if (currentState == SAFE_MODE) {
    if (resetRequested && !warning) {
      currentState = NORMAL;
    }
  }
  else if (warning) {
    currentState = WARNING;
  }
  else {
    currentState = NORMAL;
  }

  resetRequested = false;
}

void handleMQTT() {

  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  if (mqttClient.connected()) {
    mqttClient.loop();
    return;
  }

  if (millis() - lastMqttAttempt >= 5000) {

    lastMqttAttempt = millis();

    String clientId =
      "AEGIS-" + String(esp_random(), HEX);

    Serial.println("Connecting to MQTT...");

    if (mqttClient.connect(clientId.c_str())) {
      Serial.println("MQTT connected!");
    } else {
      Serial.print("MQTT connection failed: ");
      Serial.println(mqttClient.state());
    }
  }
}

void setup() {

  Serial.begin(115200);

  pinMode(TEMP_PIN, INPUT);
  pinMode(VOLTAGE_PIN, INPUT);

  analogReadResolution(12);

  WiFi.mode(WIFI_STA);
  WiFi.begin("Wokwi-GUEST", "", 6);

  mqttClient.setServer(broker, 1883);
  mqttClient.setSocketTimeout(10);
  mqttClient.setBufferSize(512);

  Serial.println("Connecting to WiFi...");
}

void loop() {

  handleMQTT();

  while (Serial.available()) {
    char command = Serial.read();

    if (command == 'R' || command == 'r') {
      resetRequested = true;
    }
  }

  unsigned long now = millis();

  if (now - lastTransmission >= interval) {

    lastTransmission = now;

    float temperature =
      (analogRead(TEMP_PIN) / 4095.0) * 120.0;

    float voltage =
      (analogRead(VOLTAGE_PIN) / 4095.0) * 5.0;

    updateState(temperature, voltage);

    char payload[256];

    snprintf(
      payload,
      sizeof(payload),
      "{\"deviceId\":\"AEGIS-001\","
      "\"uptimeMs\":%lu,"
      "\"temperature\":%.2f,"
      "\"voltage\":%.2f,"
      "\"sensorValid\":true,"
      "\"state\":\"%s\"}",
      now,
      temperature,
      voltage,
      getStateName()
    );

    Serial.println(payload);

    if (mqttClient.connected()) {
      if (!mqttClient.publish(topic, payload)) {
        Serial.println("Telemetry publish failed");
      }
    }
  }
}