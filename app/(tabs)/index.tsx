import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

type GeoImage = {
  uri: string;
  lat: string | null;
  lng: string | null;
};

export default function GeoCaptureScreen() {
  const [data, setData] = useState<GeoImage | null>(null);
  const [loadingUpload, setLoadingUpload] = useState(false);
  const [loadingGPS, setLoadingGPS] = useState(false);

  /* ================= GET LOCATION ================= */
  const fetchGPS = async () => {
    setLoadingGPS(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert("Location Required");
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      return {
        lat: position.coords.latitude.toString(),
        lng: position.coords.longitude.toString(),
      };
    } catch (e) {
      console.log(e);
      return null;
    } finally {
      setLoadingGPS(false);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();

    if (status !== "granted") {
      Alert.alert("Camera permission needed");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      allowsEditing: false,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });

    if (result.canceled) return;

    const gps = await fetchGPS();

    setData({
      uri: result.assets[0].uri,
      lat: gps?.lat ?? null,
      lng: gps?.lng ?? null,
    });
  };

  const uploadImage = async (uri: string) => {
    try {
      const res = await fetch(uri);
      const blob = await res.blob();

      const name = `geo-${Date.now()}.jpg`;
      const path = `camera/${name}`;

      const { error } = await supabase.storage
        .from("images")
        .upload(path, blob, {
          contentType: "image/jpeg",
        });

      if (error) throw error;

      const { data } = supabase.storage.from("images").getPublicUrl(path);

      return data.publicUrl;
    } catch (err) {
      console.log(err);
      return null;
    }
  };

  const saveMetadata = async (
    url: string,
    lat: string | null,
    lng: string | null,
  ) => {
    const { error } = await supabase.from("photo").insert([
      {
        image_url: url,
        latitude: lat ?? "unknown",
        longitude: lng ?? "unknown",
      },
    ]);

    if (error) throw error;
  };

  const handleUpload = async () => {
    if (!data) {
      Alert.alert("Take photo first");
      return;
    }

    setLoadingUpload(true);

    try {
      const url = await uploadImage(data.uri);

      if (!url) {
        Alert.alert("Upload failed");
        return;
      }

      await saveMetadata(url, data.lat, data.lng);

      Alert.alert("✅ Upload Success");
      setData(null);
    } catch (e) {
      Alert.alert("Failed saving data");
    } finally {
      setLoadingUpload(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <Text style={styles.heading}>GeoSnap</Text>

      <View style={styles.card}>
        {data ? (
          <>
            <Image source={{ uri: data.uri }} style={styles.preview} />

            <View style={styles.coordBox}>
              <Text style={styles.coord}>LAT: {data.lat ?? "-"}</Text>
              <Text style={styles.coord}>LNG: {data.lng ?? "-"}</Text>
            </View>
          </>
        ) : (
          <Text style={styles.empty}>No image captured</Text>
        )}
      </View>

      {loadingGPS && <ActivityIndicator size="small" color="#22c55e" />}

      <View style={styles.actions}>
        <TouchableOpacity style={styles.cameraBtn} onPress={takePhoto}>
          <Text style={styles.btnText}>Capture</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.saveBtn, (!data || loadingUpload) && { opacity: 0.4 }]}
          disabled={!data || loadingUpload}
          onPress={handleUpload}
        >
          {loadingUpload ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnText}>Upload</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#020617",
    padding: 20,
  },

  heading: {
    color: "white",
    fontSize: 30,
    fontWeight: "800",
    marginBottom: 20,
  },

  card: {
    flex: 1,
    backgroundColor: "#111827",
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    marginBottom: 20,
  },

  preview: {
    width: "100%",
    height: "80%",
  },

  coordBox: {
    padding: 15,
    width: "100%",
    backgroundColor: "#020617",
  },

  coord: {
    color: "#94a3b8",
    fontWeight: "600",
  },

  empty: {
    color: "#64748b",
    fontSize: 16,
  },

  actions: {
    flexDirection: "row",
    gap: 12,
  },

  cameraBtn: {
    flex: 1,
    backgroundColor: "#3b82f6",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },

  saveBtn: {
    flex: 1,
    backgroundColor: "#22c55e",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },

  btnText: {
    color: "white",
    fontWeight: "700",
  },
});
